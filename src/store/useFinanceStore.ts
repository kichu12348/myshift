import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { DEFAULT_FINANCE_PRESETS } from '@/constants';
import { repositories } from '@/db';
import {
  defaultFinanceSettings,
  getPaycheckSlotForDate,
  isFinanceAllocationFields,
  isLocalDate,
  isPresetSlot,
  normalizedName,
  toLocalDate,
  type FinanceAllocationFields,
  type FinancePreset,
  type FinanceRepository,
  type FinanceSettings,
  type LocalDate,
  type Paycheck,
  type PaycheckItem,
  type PaycheckSlot,
  type PresetSlot,
} from '@/domain';
import { createId, createLogger } from '@/services';
import type { StoreStatus } from './types';

const logger = createLogger('store:finance');

export interface PaycheckItemDraft extends FinanceAllocationFields {
  readonly id?: string | undefined;
  readonly presetId?: string | null | undefined;
}

export interface PresetDraft extends FinanceAllocationFields {
  readonly id?: string | undefined;
  readonly slot: PresetSlot;
}

export interface FinanceState {
  readonly settings: FinanceSettings | null;
  readonly presets: readonly FinancePreset[];
  readonly paycheck: Paycheck | null;
  readonly items: readonly PaycheckItem[];
  readonly status: StoreStatus;
  readonly error: string | null;
  readonly presetsStatus: StoreStatus;
  readonly presetsError: string | null;
  readonly reset: () => void;
  readonly initialize: (referenceDate?: LocalDate) => Promise<void>;
  readonly ensurePaycheckLoaded: (
    paycheckKey: LocalDate,
    referenceDate?: LocalDate,
  ) => Promise<void>;
  readonly updatePaycheckAmount: (
    paycheckKey: LocalDate,
    amount: number,
    makeDefault: boolean,
  ) => Promise<void>;
  readonly updatePaydaySetup: (
    anchorPaydayDate: LocalDate,
    defaultPaycheckAmount: number,
    activePaycheckKey?: LocalDate,
  ) => Promise<void>;
  readonly savePaycheckItem: (
    paycheckKey: LocalDate,
    draft: PaycheckItemDraft,
    repeatOnFutureSlot: boolean,
  ) => Promise<void>;
  readonly toggleItemPaid: (paycheckKey: LocalDate, itemId: string) => Promise<void>;
  readonly deletePaycheckItem: (paycheckKey: LocalDate, itemId: string) => Promise<void>;
  readonly applyPresetSlot: (paycheckKey: LocalDate, slot: PaycheckSlot) => Promise<void>;
  readonly clearPaycheckItems: (paycheckKey: LocalDate) => Promise<void>;
  readonly savePreset: (draft: PresetDraft) => Promise<void>;
  readonly deletePreset: (presetId: string) => Promise<void>;
}

function nextSortOrder(rows: readonly { readonly sortOrder: number }[]): number {
  return rows.reduce((max, row) => Math.max(max, row.sortOrder), 0) + 1;
}

function itemsFromPresets(
  presets: readonly FinancePreset[],
  paycheckKey: LocalDate,
  slot: PaycheckSlot,
  id: () => string,
): PaycheckItem[] {
  return presets
    .filter((preset) => preset.isActive && (preset.slot === slot || preset.slot === 'ALL'))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((preset, index) => ({
      id: id(),
      paycheckKey,
      presetId: preset.id,
      name: preset.name,
      category: preset.category,
      valueMode: preset.valueMode,
      value: preset.value,
      icon: preset.icon,
      color: preset.color,
      isPaid: false,
      sortOrder: index + 1,
    }));
}

function validateAmount(amount: number): void {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Enter a valid non-negative amount');
  }
}

export function createFinanceStore(
  repo: FinanceRepository,
  id: () => string,
): UseBoundStore<StoreApi<FinanceState>> {
  return create<FinanceState>()((set, get) => {
    let loadRequest = 0;
    let initRequest = 0;
    let activePaycheckKey: LocalDate | null = null;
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

    async function ensureBaseLoaded(
      referenceDate?: LocalDate,
    ): Promise<{ settings: FinanceSettings; presets: readonly FinancePreset[] }> {
      const refDate = referenceDate ?? toLocalDate(new Date());
      const existingSettings = get().settings;
      const settings =
        existingSettings ?? (await repo.getOrCreateSettings(defaultFinanceSettings(refDate)));
      const presets =
        get().presetsStatus === 'ready'
          ? await repo.getActivePresets()
          : await repo.seedPresetsIfEmpty(DEFAULT_FINANCE_PRESETS);
      return { settings, presets };
    }

    return {
      settings: null,
      presets: [],
      paycheck: null,
      items: [],
      status: 'idle',
      error: null,
      presetsStatus: 'idle',
      presetsError: null,

      reset(): void {
        loadRequest += 1;
        initRequest += 1;
        activePaycheckKey = null;
        set({
          settings: null,
          presets: [],
          paycheck: null,
          items: [],
          status: 'idle',
          error: null,
          presetsStatus: 'idle',
          presetsError: null,
        });
      },

      async initialize(referenceDate?: LocalDate): Promise<void> {
        const token = ++initRequest;
        set({ presetsStatus: 'loading', presetsError: null });
        try {
          await pending;
          const refDate = referenceDate ?? toLocalDate(new Date());
          const [settings, presets] = await Promise.all([
            repo.getOrCreateSettings(defaultFinanceSettings(refDate)),
            repo.seedPresetsIfEmpty(DEFAULT_FINANCE_PRESETS),
          ]);
          if (token === initRequest) {
            set({ settings, presets, presetsStatus: 'ready', presetsError: null });
          }
        } catch (error: unknown) {
          logger.error('Failed to initialize finance store', error);
          if (token === initRequest) {
            set({
              presetsStatus: 'error',
              presetsError: error instanceof Error ? error.message : 'Could not load finance data',
            });
          }
        }
      },

      async ensurePaycheckLoaded(paycheckKey: LocalDate, referenceDate?: LocalDate): Promise<void> {
        const token = ++loadRequest;
        activePaycheckKey = paycheckKey;
        set({ status: 'loading', error: null });

        try {
          if (!isLocalDate(paycheckKey)) {
            throw new Error(`Invalid paycheck date: ${String(paycheckKey)}`);
          }
          await pending;
          const { settings, presets } = await ensureBaseLoaded(referenceDate);
          let loaded = await repo.getPaycheck(paycheckKey);

          if (loaded === null || !loaded.paycheck.isInitialized) {
            const slot = getPaycheckSlotForDate(settings.anchorPaydayDate, paycheckKey);
            const paycheck: Paycheck = {
              paycheckKey,
              slot,
              amount: settings.defaultPaycheckAmount,
              isCustomAmount: false,
              isInitialized: true,
            };
            const materializedItems = itemsFromPresets(presets, paycheckKey, slot, id);
            loaded = await repo.saveNewPaycheck(paycheck, materializedItems);
          }

          if (token === loadRequest && activePaycheckKey === paycheckKey) {
            set({
              settings,
              presets,
              presetsStatus: 'ready',
              presetsError: null,
              paycheck: loaded.paycheck,
              items: loaded.items,
              status: 'ready',
              error: null,
            });
          }
        } catch (error: unknown) {
          logger.error('Failed to load paycheck', error);
          if (token === loadRequest) {
            set({
              status: 'error',
              error: error instanceof Error ? error.message : 'Could not load paycheck',
            });
          }
        }
      },

      updatePaycheckAmount(
        paycheckKey: LocalDate,
        amount: number,
        makeDefault: boolean,
      ): Promise<void> {
        return serializeWrite(async () => {
          validateAmount(amount);
          const { settings } = await ensureBaseLoaded();
          const loaded = await repo.getPaycheck(paycheckKey);
          if (loaded === null) {
            throw new Error(`Paycheck ${paycheckKey} is not loaded`);
          }

          const updatedPaycheck: Paycheck = {
            ...loaded.paycheck,
            amount,
            isCustomAmount: !makeDefault,
          };
          await repo.updatePaycheck(updatedPaycheck);

          let nextSettings = settings;
          if (makeDefault) {
            nextSettings = { ...settings, defaultPaycheckAmount: amount };
            await repo.updateSettings(nextSettings);
            await repo.updateFutureUncustomizedPaycheckAmounts(paycheckKey, amount);
          }

          if (get().paycheck?.paycheckKey === paycheckKey) {
            set({
              paycheck: updatedPaycheck,
              settings: nextSettings,
              status: 'ready',
              error: null,
            });
          } else {
            set({ settings: nextSettings });
          }
        });
      },

      updatePaydaySetup(
        anchorPaydayDate: LocalDate,
        defaultPaycheckAmount: number,
        activeKey?: LocalDate,
      ): Promise<void> {
        return serializeWrite(async () => {
          if (!isLocalDate(anchorPaydayDate)) {
            throw new Error(`Invalid payday date: ${String(anchorPaydayDate)}`);
          }
          validateAmount(defaultPaycheckAmount);

          const nextSettings: FinanceSettings = {
            id: 'default',
            anchorPaydayDate,
            defaultPaycheckAmount,
          };
          await repo.updateSettings(nextSettings);

          const fromKey = activeKey ?? anchorPaydayDate;
          await repo.reanchorFuturePaychecks(anchorPaydayDate, fromKey);
          await repo.updateFutureUncustomizedPaycheckAmounts(fromKey, defaultPaycheckAmount);

          const current = get().paycheck;
          if (current !== null && current.paycheckKey >= fromKey) {
            const updatedSlot = getPaycheckSlotForDate(anchorPaydayDate, current.paycheckKey);
            const updatedPaycheck: Paycheck = {
              ...current,
              slot: updatedSlot,
              amount: current.isCustomAmount ? current.amount : defaultPaycheckAmount,
            };
            await repo.updatePaycheck(updatedPaycheck);
            set({ settings: nextSettings, paycheck: updatedPaycheck });
            return;
          }

          set({ settings: nextSettings });
        });
      },

      savePaycheckItem(
        paycheckKey: LocalDate,
        draft: PaycheckItemDraft,
        repeatOnFutureSlot: boolean,
      ): Promise<void> {
        return serializeWrite(async () => {
          const trimmedDraft: PaycheckItemDraft = { ...draft, name: draft.name.trim() };
          if (!isFinanceAllocationFields(trimmedDraft)) {
            throw new Error('Enter a valid name and amount');
          }

          const { presets } = await ensureBaseLoaded();
          const loaded = await repo.getPaycheck(paycheckKey);
          if (loaded === null) {
            throw new Error(`Paycheck ${paycheckKey} is not loaded`);
          }

          const existingItem =
            trimmedDraft.id !== undefined
              ? loaded.items.find((item) => item.id === trimmedDraft.id)
              : undefined;

          let savedPresetId: string | null = null;
          let nextPresets = presets;

          if (repeatOnFutureSlot) {
            const linkedPreset =
              trimmedDraft.presetId !== null && trimmedDraft.presetId !== undefined
                ? presets.find((p) => p.id === trimmedDraft.presetId)
                : undefined;
            const targetSlot: PresetSlot =
              linkedPreset?.slot === 'ALL' ? 'ALL' : loaded.paycheck.slot;
            const matchedByName = presets.find(
              (p) =>
                p.slot === targetSlot &&
                normalizedName(p.name) === normalizedName(trimmedDraft.name),
            );
            const presetId = linkedPreset?.id ?? matchedByName?.id ?? id();
            const isNewlyLinked = linkedPreset === undefined || existingItem?.presetId !== presetId;

            const savedPreset = await repo.upsertPreset({
              id: presetId,
              slot: targetSlot,
              name: trimmedDraft.name,
              category: trimmedDraft.category,
              valueMode: trimmedDraft.valueMode,
              value: trimmedDraft.value,
              icon: trimmedDraft.icon,
              color: trimmedDraft.color,
              sortOrder: linkedPreset?.sortOrder ?? matchedByName?.sortOrder ?? nextSortOrder(presets),
              isActive: true,
            });
            savedPresetId = savedPreset.id;
            await repo.syncPresetToFuturePaychecks(savedPreset, paycheckKey, id, isNewlyLinked);
            nextPresets = await repo.getActivePresets();
          }

          const itemToSave: PaycheckItem = {
            id: existingItem?.id ?? trimmedDraft.id ?? id(),
            paycheckKey,
            presetId: savedPresetId,
            name: trimmedDraft.name,
            category: trimmedDraft.category,
            valueMode: trimmedDraft.valueMode,
            value: trimmedDraft.value,
            icon: trimmedDraft.icon,
            color: trimmedDraft.color,
            isPaid: existingItem?.isPaid ?? false,
            sortOrder: existingItem?.sortOrder ?? nextSortOrder(loaded.items),
          };
          await repo.upsertItem(itemToSave);

          const refreshed = await repo.getPaycheck(paycheckKey);
          if (get().paycheck?.paycheckKey === paycheckKey && refreshed !== null) {
            set({ presets: nextPresets, items: refreshed.items, status: 'ready', error: null });
          } else {
            set({ presets: nextPresets });
          }
        });
      },

      toggleItemPaid(paycheckKey: LocalDate, itemId: string): Promise<void> {
        return serializeWrite(async () => {
          const loaded = await repo.getPaycheck(paycheckKey);
          const target = loaded?.items.find((item) => item.id === itemId);
          if (target === undefined) {
            throw new Error('Bill not found on paycheck');
          }
          const nextPaid = !target.isPaid;
          await repo.setItemPaid(itemId, nextPaid);

          if (get().paycheck?.paycheckKey === paycheckKey) {
            set((state) => ({
              items: state.items.map((item) =>
                item.id === itemId ? { ...item, isPaid: nextPaid } : item,
              ),
            }));
          }
        });
      },

      deletePaycheckItem(paycheckKey: LocalDate, itemId: string): Promise<void> {
        return serializeWrite(async () => {
          await repo.deleteItem(itemId);
          if (get().paycheck?.paycheckKey === paycheckKey) {
            set((state) => ({
              items: state.items.filter((item) => item.id !== itemId),
            }));
          }
        });
      },

      applyPresetSlot(paycheckKey: LocalDate, slot: PaycheckSlot): Promise<void> {
        return serializeWrite(async () => {
          const { presets } = await ensureBaseLoaded();
          const loaded = await repo.getPaycheck(paycheckKey);
          if (loaded === null) {
            throw new Error(`Paycheck ${paycheckKey} is not loaded`);
          }
          const nextItems = itemsFromPresets(presets, paycheckKey, slot, id);
          await repo.replacePaycheckItems(paycheckKey, nextItems);

          if (get().paycheck?.paycheckKey === paycheckKey) {
            set({ items: nextItems });
          }
        });
      },

      clearPaycheckItems(paycheckKey: LocalDate): Promise<void> {
        return serializeWrite(async () => {
          await repo.replacePaycheckItems(paycheckKey, []);
          if (get().paycheck?.paycheckKey === paycheckKey) {
            set({ items: [] });
          }
        });
      },

      savePreset(draft: PresetDraft): Promise<void> {
        return serializeWrite(async () => {
          const trimmedDraft: PresetDraft = { ...draft, name: draft.name.trim() };
          if (!isFinanceAllocationFields(trimmedDraft) || !isPresetSlot(trimmedDraft.slot)) {
            throw new Error('Enter a valid preset name and amount');
          }
          const { presets } = await ensureBaseLoaded();
          const existing =
            trimmedDraft.id !== undefined ? presets.find((p) => p.id === trimmedDraft.id) : undefined;

          await repo.upsertPreset({
            id: existing?.id ?? trimmedDraft.id ?? id(),
            slot: trimmedDraft.slot,
            name: trimmedDraft.name,
            category: trimmedDraft.category,
            valueMode: trimmedDraft.valueMode,
            value: trimmedDraft.value,
            icon: trimmedDraft.icon,
            color: trimmedDraft.color,
            sortOrder: existing?.sortOrder ?? nextSortOrder(presets),
            isActive: true,
          });
          const nextPresets = await repo.getActivePresets();
          set({ presets: nextPresets, presetsStatus: 'ready', presetsError: null });
        });
      },

      deletePreset(presetId: string): Promise<void> {
        return serializeWrite(async () => {
          await repo.deactivatePreset(presetId);
          set((state) => ({
            presets: state.presets.filter((preset) => preset.id !== presetId),
          }));
        });
      },
    };
  });
}

export const useFinanceStore = createFinanceStore(repositories.finance, createId);

export const selectFinanceSettings = (state: FinanceState): FinanceSettings | null =>
  state.settings;
export const selectFinancePresets = (state: FinanceState): readonly FinancePreset[] => state.presets;
export const selectCurrentPaycheck = (state: FinanceState): Paycheck | null => state.paycheck;
export const selectPaycheckItems = (state: FinanceState): readonly PaycheckItem[] => state.items;
export const selectFinanceStatus = (state: FinanceState): StoreStatus => state.status;
export const selectFinanceError = (state: FinanceState): string | null => state.error;
