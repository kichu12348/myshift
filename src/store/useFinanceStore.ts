import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { DEFAULT_FINANCE_CHECK_TEMPLATES, DEFAULT_FINANCE_TEMPLATE_ITEMS } from '@/constants';
import { repositories } from '@/db';
import {
  findOverlappingCheck,
  isFinanceAllocationFields,
  isFinanceCheck,
  isFinanceCheckTemplate,
  isLocalDate,
  isValidDateRange,
  resolveRange,
  sortChecksChronologically,
  type FinanceAllocationFields,
  type FinanceCheck,
  type FinanceCheckItem,
  type FinanceCheckTemplate,
  type FinanceRepository,
  type FinanceTemplateItem,
  type LocalDate,
  type ResolvedShift,
  type Rotation,
  type RotationException,
  type Shift,
  type ShiftTemplate,
} from '@/domain';
import { createId, createLogger } from '@/services';
import type { StoreStatus } from './types';

const logger = createLogger('store:finance');

export interface FinanceShiftDataSource {
  readonly getShiftsByDateRange: (from: LocalDate, to: LocalDate) => Promise<Shift[]>;
  readonly getExceptionsByDateRange: (
    from: LocalDate,
    to: LocalDate,
  ) => Promise<RotationException[]>;
  readonly getAllRotations: () => Promise<Rotation[]>;
  readonly getAllTemplates: () => Promise<ShiftTemplate[]>;
}

export interface CreateCheckInput {
  readonly name: string;
  readonly startDate: LocalDate;
  readonly endDate: LocalDate;
  readonly color: string;
  readonly templateId: string | null;
  readonly manualAmountOverride: number | null;
}

export interface CheckItemDraft extends FinanceAllocationFields {
  readonly id?: string | undefined;
  readonly templateItemId?: string | null | undefined;
}

export interface CheckTemplateDraft {
  readonly id?: string | undefined;
  readonly name: string;
  readonly color: string;
  readonly defaultDurationDays: number | null;
  readonly defaultStartDay: number | null;
  readonly defaultEndDay: number | null;
}

export interface TemplateItemDraft extends FinanceAllocationFields {
  readonly id?: string | undefined;
}

export interface FinanceState {
  readonly checkTemplates: readonly FinanceCheckTemplate[];
  readonly templateItems: readonly FinanceTemplateItem[];
  readonly checks: readonly FinanceCheck[];
  readonly checkItems: readonly FinanceCheckItem[];
  readonly resolvedShifts: readonly ResolvedShift[];
  readonly shiftTemplates: readonly ShiftTemplate[];
  readonly status: StoreStatus;
  readonly error: string | null;
  readonly reset: () => void;
  readonly initialize: () => Promise<void>;
  readonly refreshShiftData: () => Promise<void>;
  readonly createCheck: (input: CreateCheckInput) => Promise<FinanceCheck>;
  readonly updateCheck: (check: FinanceCheck) => Promise<void>;
  readonly updateCheckIncomeOverride: (
    checkId: string,
    manualAmountOverride: number | null,
  ) => Promise<void>;
  readonly deleteCheck: (checkId: string) => Promise<void>;
  readonly saveCheckItem: (
    checkId: string,
    draft: CheckItemDraft,
    syncToTemplate: boolean,
  ) => Promise<void>;
  readonly toggleCheckItemPaid: (itemId: string) => Promise<void>;
  readonly deleteCheckItem: (itemId: string) => Promise<void>;
  readonly saveCheckTemplate: (draft: CheckTemplateDraft) => Promise<FinanceCheckTemplate>;
  readonly deleteCheckTemplate: (templateId: string) => Promise<void>;
  readonly saveTemplateItem: (
    templateId: string,
    draft: TemplateItemDraft,
  ) => Promise<FinanceTemplateItem>;
  readonly deleteTemplateItem: (itemId: string) => Promise<void>;
}

const defaultShiftDataSource: FinanceShiftDataSource = {
  getShiftsByDateRange: (from, to) => repositories.shifts.getByDateRange(from, to),
  getExceptionsByDateRange: (from, to) => repositories.rotationExceptions.getByDateRange(from, to),
  getAllRotations: () => repositories.rotations.getAll(),
  getAllTemplates: () => repositories.templates.getAll({ includeArchived: true }),
};

function nextSortOrder(rows: readonly { readonly sortOrder: number }[]): number {
  return rows.reduce((max, row) => Math.max(max, row.sortOrder), 0) + 1;
}

function sortItems<T extends { readonly sortOrder: number; readonly id: string }>(
  rows: readonly T[],
): T[] {
  return [...rows].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
}

function sortTemplates(rows: readonly FinanceCheckTemplate[]): FinanceCheckTemplate[] {
  return [...rows].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

async function queryShiftsForChecks(
  checks: readonly FinanceCheck[],
  shiftSource: FinanceShiftDataSource,
): Promise<{
  readonly resolvedShifts: readonly ResolvedShift[];
  readonly shiftTemplates: readonly ShiftTemplate[];
}> {
  if (checks.length === 0) {
    return { resolvedShifts: [], shiftTemplates: [] };
  }
  const sorted = sortChecksChronologically(checks);
  const minStart = sorted[0]?.startDate;
  const maxEnd = sorted.reduce(
    (max, check) => (check.endDate > max ? check.endDate : max),
    sorted[0]?.endDate ?? '1970-01-01',
  );
  if (minStart === undefined || !isLocalDate(minStart) || !isLocalDate(maxEnd)) {
    return { resolvedShifts: [], shiftTemplates: [] };
  }

  const [manualShifts, exceptions, rotations, shiftTemplates] = await Promise.all([
    shiftSource.getShiftsByDateRange(minStart, maxEnd),
    shiftSource.getExceptionsByDateRange(minStart, maxEnd),
    shiftSource.getAllRotations(),
    shiftSource.getAllTemplates(),
  ]);

  const templatesById = new Map<string, ShiftTemplate>();
  for (const template of shiftTemplates) {
    templatesById.set(template.id, template);
  }

  const resolvedShifts: ResolvedShift[] = [];
  for (const check of sorted) {
    const resolvedDays = resolveRange(check.startDate, check.endDate, {
      rotations,
      exceptions,
      manualShifts,
      templatesById,
    });
    for (const day of resolvedDays.values()) {
      for (const shift of day.shifts) {
        resolvedShifts.push(shift);
      }
    }
  }

  return { resolvedShifts, shiftTemplates };
}

export function createFinanceStore(
  repo: FinanceRepository,
  id: () => string,
  shiftSource: FinanceShiftDataSource = defaultShiftDataSource,
): UseBoundStore<StoreApi<FinanceState>> {
  return create<FinanceState>()((set, get) => {
    let loadRequest = 0;
    let shiftRefreshRequest = 0;
    let pending = Promise.resolve();

    function serializeWrite<T>(operation: () => Promise<T>): Promise<T> {
      const next = pending.then(operation);
      pending = next.then(
        () => undefined,
        (error: unknown) => {
          logger.error('Finance write failed', error);
        },
      );
      return next;
    }

    return {
      checkTemplates: [],
      templateItems: [],
      checks: [],
      checkItems: [],
      resolvedShifts: [],
      shiftTemplates: [],
      status: 'idle',
      error: null,

      reset(): void {
        loadRequest += 1;
        shiftRefreshRequest += 1;
        set({
          checkTemplates: [],
          templateItems: [],
          checks: [],
          checkItems: [],
          resolvedShifts: [],
          shiftTemplates: [],
          status: 'idle',
          error: null,
        });
      },

      async initialize(): Promise<void> {
        const token = ++loadRequest;
        set({ status: 'loading', error: null });
        try {
          await pending;
          await repo.seedTemplatesIfEmpty(
            DEFAULT_FINANCE_CHECK_TEMPLATES,
            DEFAULT_FINANCE_TEMPLATE_ITEMS,
          );
          const data = await repo.loadAll();
          const shiftData = await queryShiftsForChecks(data.checks, shiftSource);
          if (token === loadRequest) {
            set({
              checkTemplates: sortTemplates(data.checkTemplates),
              templateItems: sortItems(data.templateItems),
              checks: sortChecksChronologically(data.checks),
              checkItems: sortItems(data.checkItems),
              resolvedShifts: shiftData.resolvedShifts,
              shiftTemplates: shiftData.shiftTemplates,
              status: 'ready',
              error: null,
            });
          }
        } catch (error: unknown) {
          logger.error('Failed to initialize finance store', error);
          if (token === loadRequest) {
            set({
              status: 'error',
              error: error instanceof Error ? error.message : 'Could not load finance data',
            });
          }
        }
      },

      async refreshShiftData(): Promise<void> {
        const token = ++shiftRefreshRequest;
        try {
          const shiftData = await queryShiftsForChecks(get().checks, shiftSource);
          if (token === shiftRefreshRequest) {
            set({
              resolvedShifts: shiftData.resolvedShifts,
              shiftTemplates: shiftData.shiftTemplates,
            });
          }
        } catch (error: unknown) {
          logger.error('Failed to refresh shift earnings for checks', error);
        }
      },

      createCheck(input): Promise<FinanceCheck> {
        return serializeWrite(async () => {
          const trimmedName = input.name.trim();
          const check: FinanceCheck = {
            id: id(),
            name: trimmedName,
            startDate: input.startDate,
            endDate: input.endDate,
            color: input.color,
            templateId: input.templateId,
            manualAmountOverride: input.manualAmountOverride,
            sortOrder: nextSortOrder(get().checks),
          };
          if (!isFinanceCheck(check)) {
            throw new Error('Enter a valid check name and date range');
          }
          const conflict = findOverlappingCheck(check.startDate, check.endDate, get().checks);
          if (conflict !== null) {
            throw new Error(
              `Cannot overlap with "${conflict.name}" (${conflict.startDate} – ${conflict.endDate})`,
            );
          }

          const matchingTemplateItems =
            input.templateId !== null
              ? get()
                  .templateItems.filter((item) => item.templateId === input.templateId)
                  .sort((a, b) => a.sortOrder - b.sortOrder)
              : [];

          const createdItems: FinanceCheckItem[] = matchingTemplateItems.map((tplItem, idx) => ({
            id: id(),
            checkId: check.id,
            templateItemId: tplItem.id,
            name: tplItem.name,
            category: tplItem.category,
            valueMode: tplItem.valueMode,
            value: tplItem.value,
            icon: tplItem.icon,
            color: tplItem.color,
            isPaid: false,
            sortOrder: idx + 1,
          }));

          await repo.insertCheckWithItems(check, createdItems);
          const nextChecks = sortChecksChronologically([...get().checks, check]);
          const shiftData = await queryShiftsForChecks(nextChecks, shiftSource);
          set({
            checks: nextChecks,
            checkItems: sortItems([...get().checkItems, ...createdItems]),
            resolvedShifts: shiftData.resolvedShifts,
            shiftTemplates: shiftData.shiftTemplates,
            status: 'ready',
            error: null,
          });
          return check;
        });
      },

      updateCheck(check): Promise<void> {
        return serializeWrite(async () => {
          const cleaned: FinanceCheck = { ...check, name: check.name.trim() };
          if (!isFinanceCheck(cleaned)) {
            throw new Error('Enter a valid check name and date range');
          }
          if (!isValidDateRange(cleaned.startDate, cleaned.endDate)) {
            throw new Error('End date cannot be earlier than start date');
          }
          const conflict = findOverlappingCheck(
            cleaned.startDate,
            cleaned.endDate,
            get().checks,
            cleaned.id,
          );
          if (conflict !== null) {
            throw new Error(
              `Cannot overlap with "${conflict.name}" (${conflict.startDate} – ${conflict.endDate})`,
            );
          }

          await repo.updateCheck(cleaned);
          const nextChecks = sortChecksChronologically(
            get().checks.map((existing) => (existing.id === cleaned.id ? cleaned : existing)),
          );
          const shiftData = await queryShiftsForChecks(nextChecks, shiftSource);
          set({
            checks: nextChecks,
            resolvedShifts: shiftData.resolvedShifts,
            shiftTemplates: shiftData.shiftTemplates,
          });
        });
      },

      updateCheckIncomeOverride(checkId, manualAmountOverride): Promise<void> {
        return serializeWrite(async () => {
          const existing = get().checks.find((c) => c.id === checkId);
          if (existing === undefined) {
            throw new Error('Check not found');
          }
          const updated: FinanceCheck = { ...existing, manualAmountOverride };
          if (!isFinanceCheck(updated)) {
            throw new Error('Enter a valid non-negative amount');
          }
          await repo.updateCheck(updated);
          set({
            checks: sortChecksChronologically(
              get().checks.map((c) => (c.id === checkId ? updated : c)),
            ),
          });
        });
      },

      deleteCheck(checkId): Promise<void> {
        return serializeWrite(async () => {
          await repo.deleteCheck(checkId);
          const nextChecks = get().checks.filter((c) => c.id !== checkId);
          const nextItems = get().checkItems.filter((item) => item.checkId !== checkId);
          const shiftData = await queryShiftsForChecks(nextChecks, shiftSource);
          set({
            checks: nextChecks,
            checkItems: nextItems,
            resolvedShifts: shiftData.resolvedShifts,
            shiftTemplates: shiftData.shiftTemplates,
          });
        });
      },

      saveCheckItem(checkId, draft, syncToTemplate): Promise<void> {
        return serializeWrite(async () => {
          const trimmedDraft: CheckItemDraft = { ...draft, name: draft.name.trim() };
          if (!isFinanceAllocationFields(trimmedDraft)) {
            throw new Error('Enter a valid name and amount');
          }
          const check = get().checks.find((c) => c.id === checkId);
          if (check === undefined) {
            throw new Error('Check not found');
          }

          const checkSpecificItems = get().checkItems.filter((item) => item.checkId === checkId);
          const existing =
            trimmedDraft.id !== undefined
              ? checkSpecificItems.find((item) => item.id === trimmedDraft.id)
              : undefined;

          let templateItemId = existing?.templateItemId ?? trimmedDraft.templateItemId ?? null;
          let nextTemplateItems = [...get().templateItems];

          if (syncToTemplate) {
            const linkedTplItem =
              templateItemId !== null
                ? nextTemplateItems.find((ti) => ti.id === templateItemId)
                : undefined;

            if (linkedTplItem !== undefined) {
              const updatedTplItem: FinanceTemplateItem = {
                ...linkedTplItem,
                name: trimmedDraft.name,
                category: trimmedDraft.category,
                valueMode: trimmedDraft.valueMode,
                value: trimmedDraft.value,
                icon: trimmedDraft.icon,
                color: trimmedDraft.color,
              };
              const savedTplItem = await repo.upsertTemplateItem(updatedTplItem);
              nextTemplateItems = sortItems(
                nextTemplateItems.map((ti) => (ti.id === savedTplItem.id ? savedTplItem : ti)),
              );
            } else if (check.templateId !== null) {
              const newTplItem: FinanceTemplateItem = {
                id: id(),
                templateId: check.templateId,
                name: trimmedDraft.name,
                category: trimmedDraft.category,
                valueMode: trimmedDraft.valueMode,
                value: trimmedDraft.value,
                icon: trimmedDraft.icon,
                color: trimmedDraft.color,
                sortOrder: nextSortOrder(
                  nextTemplateItems.filter((ti) => ti.templateId === check.templateId),
                ),
              };
              const savedTplItem = await repo.upsertTemplateItem(newTplItem);
              templateItemId = savedTplItem.id;
              nextTemplateItems = sortItems([...nextTemplateItems, savedTplItem]);
            }
          }

          const itemToSave: FinanceCheckItem = {
            id: existing?.id ?? id(),
            checkId,
            templateItemId,
            name: trimmedDraft.name,
            category: trimmedDraft.category,
            valueMode: trimmedDraft.valueMode,
            value: trimmedDraft.value,
            icon: trimmedDraft.icon,
            color: trimmedDraft.color,
            isPaid: existing?.isPaid ?? false,
            sortOrder: existing?.sortOrder ?? nextSortOrder(checkSpecificItems),
          };
          const saved = await repo.upsertCheckItem(itemToSave);
          const nextCheckItems = existing
            ? get().checkItems.map((i) => (i.id === saved.id ? saved : i))
            : [...get().checkItems, saved];

          set({
            checkItems: sortItems(nextCheckItems),
            templateItems: nextTemplateItems,
          });
        });
      },

      toggleCheckItemPaid(itemId): Promise<void> {
        return serializeWrite(async () => {
          const existing = get().checkItems.find((item) => item.id === itemId);
          if (existing === undefined) {
            return;
          }
          const nextPaid = !existing.isPaid;
          await repo.setCheckItemPaid(itemId, nextPaid);
          set({
            checkItems: get().checkItems.map((item) =>
              item.id === itemId ? { ...item, isPaid: nextPaid } : item,
            ),
          });
        });
      },

      deleteCheckItem(itemId): Promise<void> {
        return serializeWrite(async () => {
          await repo.deleteCheckItem(itemId);
          set({
            checkItems: get().checkItems.filter((item) => item.id !== itemId),
          });
        });
      },

      saveCheckTemplate(draft): Promise<FinanceCheckTemplate> {
        return serializeWrite(async () => {
          const existing =
            draft.id !== undefined
              ? get().checkTemplates.find((t) => t.id === draft.id)
              : undefined;
          const candidate: FinanceCheckTemplate = {
            id: existing?.id ?? draft.id ?? id(),
            name: draft.name.trim(),
            color: draft.color,
            defaultDurationDays: draft.defaultDurationDays,
            defaultStartDay: draft.defaultStartDay,
            defaultEndDay: draft.defaultEndDay,
            sortOrder: existing?.sortOrder ?? nextSortOrder(get().checkTemplates),
          };
          if (!isFinanceCheckTemplate(candidate)) {
            throw new Error('Enter a valid template name and schedule settings');
          }
          const saved = await repo.upsertCheckTemplate(candidate);
          const nextTemplates = existing
            ? get().checkTemplates.map((t) => (t.id === saved.id ? saved : t))
            : [...get().checkTemplates, saved];
          set({ checkTemplates: sortTemplates(nextTemplates) });
          return saved;
        });
      },

      deleteCheckTemplate(templateId): Promise<void> {
        return serializeWrite(async () => {
          const removedItemIds = new Set(
            get()
              .templateItems.filter((i) => i.templateId === templateId)
              .map((i) => i.id),
          );
          await repo.deleteCheckTemplate(templateId);
          set({
            checkTemplates: get().checkTemplates.filter((t) => t.id !== templateId),
            templateItems: get().templateItems.filter((i) => i.templateId !== templateId),
            checks: get().checks.map((c) =>
              c.templateId === templateId ? { ...c, templateId: null } : c,
            ),
            checkItems: get().checkItems.map((ci) =>
              ci.templateItemId !== null && removedItemIds.has(ci.templateItemId)
                ? { ...ci, templateItemId: null }
                : ci,
            ),
          });
        });
      },

      saveTemplateItem(templateId, draft): Promise<FinanceTemplateItem> {
        return serializeWrite(async () => {
          const trimmedDraft: TemplateItemDraft = { ...draft, name: draft.name.trim() };
          if (!isFinanceAllocationFields(trimmedDraft)) {
            throw new Error('Enter a valid name and amount');
          }
          const siblings = get().templateItems.filter((i) => i.templateId === templateId);
          const existing =
            trimmedDraft.id !== undefined
              ? siblings.find((i) => i.id === trimmedDraft.id)
              : undefined;

          const itemToSave: FinanceTemplateItem = {
            id: existing?.id ?? trimmedDraft.id ?? id(),
            templateId,
            name: trimmedDraft.name,
            category: trimmedDraft.category,
            valueMode: trimmedDraft.valueMode,
            value: trimmedDraft.value,
            icon: trimmedDraft.icon,
            color: trimmedDraft.color,
            sortOrder: existing?.sortOrder ?? nextSortOrder(siblings),
          };
          const saved = await repo.upsertTemplateItem(itemToSave);
          const nextItems = existing
            ? get().templateItems.map((i) => (i.id === saved.id ? saved : i))
            : [...get().templateItems, saved];
          set({ templateItems: sortItems(nextItems) });
          return saved;
        });
      },

      deleteTemplateItem(itemId): Promise<void> {
        return serializeWrite(async () => {
          await repo.deleteTemplateItem(itemId);
          set({
            templateItems: get().templateItems.filter((i) => i.id !== itemId),
            checkItems: get().checkItems.map((ci) =>
              ci.templateItemId === itemId ? { ...ci, templateItemId: null } : ci,
            ),
          });
        });
      },
    };
  });
}

export const useFinanceStore = createFinanceStore(repositories.finance, createId);

export const selectCheckTemplates = (state: FinanceState): readonly FinanceCheckTemplate[] =>
  state.checkTemplates;
export const selectTemplateItems = (state: FinanceState): readonly FinanceTemplateItem[] =>
  state.templateItems;
export const selectChecks = (state: FinanceState): readonly FinanceCheck[] => state.checks;
export const selectCheckItems = (state: FinanceState): readonly FinanceCheckItem[] =>
  state.checkItems;
export const selectFinanceResolvedShifts = (state: FinanceState): readonly ResolvedShift[] =>
  state.resolvedShifts;
export const selectFinanceShiftTemplates = (state: FinanceState): readonly ShiftTemplate[] =>
  state.shiftTemplates;
export const selectFinanceStatus = (state: FinanceState): StoreStatus => state.status;
export const selectFinanceError = (state: FinanceState): string | null => state.error;
