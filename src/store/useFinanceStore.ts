import { DEFAULT_FINANCE_TEMPLATES } from '@/constants';
import { create } from 'zustand';
import {
  DEFAULT_PAY_CYCLE_PROFILE,
  DEFAULT_PAY_CYCLE_SETTINGS,
  generatePayPeriodsForMonth,
  isPaycheckSlot,
  isPayPeriodKey,
  isValidPayCycleSettings,
  isPeriodOverrideMap,
  type PaycheckViewFilter,
  type PayCycleSettings,
  type PayPeriodOverride,
  cloneMonthFinanceStructure,
  compareLocalDates,
  isFinanceRuleType,
  isFinanceValueMode,
  isLocalDate,
  populateMonthFromTemplates,
  type FinanceTemplate,
  type MonthlyFinanceConfig,
  type MonthlyFinanceEntry,
  type PayCycleProfile,
} from '@/domain';
import { repositories } from '@/db';
import { createId, createLogger } from '@/services';
import type { StoreStatus } from './types';

const logger = createLogger('store:finance');

export interface FinanceState {
  readonly payCycleProfile: PayCycleProfile;
  readonly viewedMonthKey: string | null;
  readonly activePaycheckFilter: PaycheckViewFilter;
  readonly periodOverridesByKey: Record<string, PayPeriodOverride>;
  readonly setActivePaycheckFilter: (filter: PaycheckViewFilter) => void;
  readonly updatePayCycleSettings: (
    monthKey: string,
    patch: Partial<PayCycleSettings>,
  ) => Promise<void>;
  readonly setPayPeriodOverride: (periodKey: string, patch: PayPeriodOverride) => Promise<void>;
  readonly savePaycheckPlan: (
    monthKey: string,
    settings: PayCycleSettings,
    patches: Readonly<Record<string, PayPeriodOverride>>,
  ) => Promise<void>;
  readonly applyDefaultTemplatesToMonth: (monthKey: string) => Promise<void>;
  readonly templates: FinanceTemplate[];
  readonly monthlyConfigs: Record<string, MonthlyFinanceConfig>;
  readonly monthlyEntries: Record<string, MonthlyFinanceEntry[]>;
  readonly status: StoreStatus;
  readonly error: string | null;

  readonly loadPayCycleProfile: () => Promise<void>;
  readonly loadTemplates: (includeInactive?: boolean) => Promise<void>;
  readonly loadMonthData: (monthKey: string, followingMonthKey?: string) => Promise<void>;
  readonly savePayCycleProfile: (profile: PayCycleProfile) => Promise<void>;
  readonly setMonthDateRangeOverride: (
    monthKey: string,
    startDate: string | null,
    endDate: string | null,
  ) => Promise<void>;
  readonly setPayPeriodDates: (
    monthKey: string,
    startDate: string,
    endDate: string,
  ) => Promise<void>;
  readonly setManualGrossOverride: (monthKey: string, amount: number | null) => Promise<void>;
  readonly upsertMonthlyEntry: (monthKey: string, entry: MonthlyFinanceEntry) => Promise<void>;
  readonly deleteMonthlyEntry: (monthKey: string, id: string) => Promise<void>;
  readonly toggleEntryPaid: (monthKey: string, id: string) => Promise<void>;
  readonly upsertFinanceTemplate: (template: FinanceTemplate) => Promise<void>;
  readonly deleteFinanceTemplate: (id: string) => Promise<void>;
  readonly copyStructureFromMonth: (
    sourceMonthKey: string,
    targetMonthKey: string,
  ) => Promise<void>;
  readonly resetMonthToDefaultTemplates: (monthKey: string) => Promise<void>;
  readonly getConfiguredMonths: () => Promise<string[]>;
  readonly reset: () => void;
}

function replaceOverrides(
  current: Record<string, PayPeriodOverride>,
  monthKey: string,
  config?: MonthlyFinanceConfig | null,
): Record<string, PayPeriodOverride> {
  return {
    ...Object.fromEntries(
      Object.entries(current).filter(([key]) => !key.startsWith(monthKey + ':')),
    ),
    ...config?.periodOverridesByKey,
  };
}

export const useFinanceStore = create<FinanceState>()((set, get) => {
  let monthRequest = 0;
  let templateRequest = 0;
  let profileRequest = 0;
  let activeMonth: string | null = null;
  let pendingWrite = Promise.resolve();
  function serialize(write: () => Promise<void>): Promise<void> {
    const result = pendingWrite.then(write);
    pendingWrite = result.catch((error: unknown) =>
      logger.error('Finance month write failed', error),
    );
    return result;
  }

  async function readConfig(monthKey: string): Promise<MonthlyFinanceConfig> {
    if (!isLocalDate(monthKey + '-01')) throw new RangeError('Invalid month key');
    return (
      get().monthlyConfigs[monthKey] ??
      (await repositories.finance.getMonthlyConfig(monthKey)) ?? {
        ...DEFAULT_PAY_CYCLE_SETTINGS,
        monthKey,
        customStartDate: null,
        customEndDate: null,
        manualGrossOverride: null,
        notes: '',
        anchorPaydayDate: get().payCycleProfile.anchorPaydayDate,
      }
    );
  }

  function validatePeriods(config: MonthlyFinanceConfig) {
    const settings = { ...DEFAULT_PAY_CYCLE_SETTINGS, ...config };
    const profile = get().payCycleProfile;
    return generatePayPeriodsForMonth(
      config.monthKey,
      settings.payFrequency,
      settings.anchorPaydayDate,
      profile.isConfigured ? profile.paydayDayOfMonth : 31,
      config.periodOverridesByKey,
    );
  }
  function publish(config: MonthlyFinanceConfig, entries?: MonthlyFinanceEntry[]): void {
    const key = config.monthKey;
    set((state) => ({
      monthlyConfigs: { ...state.monthlyConfigs, [key]: config },
      periodOverridesByKey: replaceOverrides(state.periodOverridesByKey, key, config),
      ...(entries ? { monthlyEntries: { ...state.monthlyEntries, [key]: entries } } : {}),
      ...((activeMonth === null || activeMonth === key) &&
      state.monthlyConfigs[key]?.payFrequency !== config.payFrequency
        ? {
            activePaycheckFilter:
              config.payFrequency === 'biweekly' || config.payFrequency === 'semimonthly'
                ? 1
                : 'all',
          }
        : {}),
    }));
  }

  function editConfig(
    monthKey: string,
    edit: (current: MonthlyFinanceConfig) => MonthlyFinanceConfig,
  ): Promise<void> {
    return serialize(async () => {
      const updated = edit(await readConfig(monthKey));
      await repositories.finance.upsertMonthlyConfig(updated);
      publish(updated);
    });
  }

  return {
    viewedMonthKey: null,
    activePaycheckFilter: 'all',
    periodOverridesByKey: {},
    setActivePaycheckFilter(filter): void {
      if (filter !== 'all' && filter !== 1 && filter !== 2 && filter !== 3)
        throw new RangeError('Invalid paycheck filter');
      set({ activePaycheckFilter: filter });
    },
    updatePayCycleSettings(monthKey, patch): Promise<void> {
      return editConfig(monthKey, (current) => {
        const updated = { ...DEFAULT_PAY_CYCLE_SETTINGS, ...current, ...patch };
        if (!isValidPayCycleSettings(updated)) throw new RangeError('Invalid pay cycle settings');
        validatePeriods(updated);
        return updated;
      });
    },
    savePaycheckPlan(monthKey, settings, patches): Promise<void> {
      return editConfig(monthKey, (current) => {
        if (!isValidPayCycleSettings(settings) || !isPeriodOverrideMap(patches, monthKey))
          throw new RangeError('Invalid paycheck settings');
        const overrides = { ...current.periodOverridesByKey };
        for (const [key, patch] of Object.entries(patches))
          overrides[key] = { ...overrides[key], ...patch };
        const updated = { ...current, ...settings, periodOverridesByKey: overrides };
        validatePeriods(updated);
        return updated;
      });
    },
    async setPayPeriodOverride(periodKey, patch): Promise<void> {
      if (!isPayPeriodKey(periodKey)) throw new RangeError('Invalid period key');
      const monthKey = periodKey.slice(0, 7);
      await editConfig(monthKey, (current) => {
        const overrides = {
          ...current.periodOverridesByKey,
          [periodKey]: { ...current.periodOverridesByKey?.[periodKey], ...patch },
        };
        if (!isPeriodOverrideMap(overrides, monthKey))
          throw new RangeError('Invalid pay period override');
        const periods = validatePeriods({ ...current, periodOverridesByKey: overrides });
        if (!periods.some((period) => period.periodKey === periodKey))
          throw new RangeError('Paycheck does not exist in this month');
        return { ...current, periodOverridesByKey: overrides };
      });
    },
    payCycleProfile: DEFAULT_PAY_CYCLE_PROFILE,
    templates: [],
    monthlyConfigs: {},
    monthlyEntries: {},
    status: 'idle',
    error: null,

    reset(): void {
      monthRequest++;
      profileRequest++;
      templateRequest++;
      activeMonth = null;
      set({
        viewedMonthKey: null,
        activePaycheckFilter: 'all',
        periodOverridesByKey: {},
        payCycleProfile: DEFAULT_PAY_CYCLE_PROFILE,
        templates: [],
        monthlyConfigs: {},
        monthlyEntries: {},
        status: 'idle',
        error: null,
      });
    },

    async loadPayCycleProfile(): Promise<void> {
      const request = ++profileRequest;
      set({ status: 'loading', error: null });
      try {
        const profile = await repositories.finance.getPayCycleProfile();
        if (request !== profileRequest) return;
        set({ payCycleProfile: profile, status: 'ready', error: null });
      } catch (err: unknown) {
        if (request !== profileRequest) return;
        const message = err instanceof Error ? err.message : 'Failed to load pay cycle profile';
        logger.error('Failed to load pay cycle profile', err);
        set({ status: 'error', error: message });
      }
    },

    async loadTemplates(includeInactive?: boolean): Promise<void> {
      const request = ++templateRequest;
      set({ status: 'loading', error: null });
      try {
        const templates = await repositories.finance.getTemplates(
          includeInactive !== undefined ? { includeInactive } : undefined,
        );
        if (request === templateRequest) set({ templates, status: 'ready', error: null });
      } catch (err: unknown) {
        if (request !== templateRequest) return;
        logger.error('Failed to load finance templates', err);
        set({
          status: 'error',
          error: err instanceof Error ? err.message : 'Failed to load templates',
        });
      }
    },

    async loadMonthData(monthKey: string, followingMonthKey?: string): Promise<void> {
      const request = ++monthRequest;
      const before = get();
      set({ status: 'loading', error: null });
      try {
        const [config, entries, following] = await Promise.all([
          repositories.finance.getMonthlyConfig(monthKey),
          repositories.finance.getMonthlyEntries(monthKey),
          followingMonthKey ? repositories.finance.getMonthlyConfig(followingMonthKey) : null,
        ]);
        if (request !== monthRequest) return;
        const previousMonth = activeMonth;
        activeMonth = monthKey;
        set((state) => {
          const current = state.monthlyConfigs[monthKey];
          const effective = current !== before.monthlyConfigs[monthKey] ? current : config;
          const configs = { ...state.monthlyConfigs };
          if (
            followingMonthKey &&
            before.monthlyConfigs[followingMonthKey] === state.monthlyConfigs[followingMonthKey]
          ) {
            if (following?.monthKey === followingMonthKey) configs[followingMonthKey] = following;
            else delete configs[followingMonthKey];
          }
          if (effective) configs[monthKey] = effective;
          else delete configs[monthKey];
          const isMulti =
            effective?.payFrequency === 'biweekly' || effective?.payFrequency === 'semimonthly';
          return {
            viewedMonthKey: monthKey,
            monthlyConfigs: configs,
            periodOverridesByKey: replaceOverrides(state.periodOverridesByKey, monthKey, effective),
            monthlyEntries:
              state.monthlyEntries[monthKey] === before.monthlyEntries[monthKey]
                ? { ...state.monthlyEntries, [monthKey]: entries }
                : state.monthlyEntries,
            activePaycheckFilter:
              previousMonth !== monthKey || current?.payFrequency !== effective?.payFrequency
                ? isMulti
                  ? 1
                  : 'all'
                : state.activePaycheckFilter,
            status: 'ready',
            error: null,
          };
        });
      } catch (err: unknown) {
        if (request !== monthRequest) return;
        logger.error('Failed to load finance month ' + monthKey, err);
        set({
          status: 'error',
          error: err instanceof Error ? err.message : 'Failed to load finance month',
        });
      }
    },

    async savePayCycleProfile(profile: PayCycleProfile): Promise<void> {
      if (profile.paydayDayOfMonth < 1 || profile.paydayDayOfMonth > 31) {
        throw new Error(
          `paydayDayOfMonth must be between 1 and 31, got ${profile.paydayDayOfMonth}`,
        );
      }
      if (profile.cycleLengthDays < 1) {
        throw new Error(`cycleLengthDays must be at least 1, got ${profile.cycleLengthDays}`);
      }

      try {
        await repositories.finance.savePayCycleProfile(profile);
        set({ payCycleProfile: profile });
      } catch (err: unknown) {
        logger.error('Failed to save pay cycle profile', err);
        throw err;
      }
    },

    async setMonthDateRangeOverride(
      monthKey: string,
      startDate: string | null,
      endDate: string | null,
    ): Promise<void> {
      if (startDate !== null && !isLocalDate(startDate)) {
        throw new Error(`Invalid customStartDate: ${startDate}`);
      }
      if (endDate !== null && !isLocalDate(endDate)) {
        throw new Error(`Invalid customEndDate: ${endDate}`);
      }
      if (startDate !== null && endDate !== null && compareLocalDates(startDate, endDate) > 0) {
        throw new Error(
          `customStartDate (${startDate}) cannot be after customEndDate (${endDate})`,
        );
      }

      await editConfig(monthKey, (current) => ({
        ...current,
        customStartDate: startDate,
        customEndDate: endDate,
      }));
    },

    async setPayPeriodDates(monthKey: string, startDate: string, endDate: string): Promise<void> {
      if (!isLocalDate(startDate)) {
        throw new Error(`Invalid periodStartDate: ${startDate}`);
      }
      if (!isLocalDate(endDate)) {
        throw new Error(`Invalid periodEndDate: ${endDate}`);
      }
      if (compareLocalDates(startDate, endDate) > 0) {
        throw new Error(
          `periodStartDate (${startDate}) cannot be after periodEndDate (${endDate})`,
        );
      }

      await editConfig(monthKey, (current) => ({
        ...current,
        customStartDate: startDate,
        customEndDate: endDate,
        periodStartDate: startDate,
        periodEndDate: endDate,
      }));
    },

    async setManualGrossOverride(monthKey: string, amount: number | null): Promise<void> {
      if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
        throw new Error('manualGrossOverride must be null or a non-negative number');
      }

      await editConfig(monthKey, (current) => ({
        ...current,
        manualGrossOverride: amount !== null ? Math.round(amount * 100) / 100 : null,
      }));
    },

    async upsertMonthlyEntry(monthKey: string, entry: MonthlyFinanceEntry): Promise<void> {
      if (!isPaycheckSlot(entry.paycheckSlot)) throw new RangeError('Invalid paycheck slot');
      if (!entry.name || entry.name.trim().length === 0) {
        throw new Error('Monthly finance entry name cannot be empty');
      }
      if (!Number.isFinite(entry.value) || entry.value < 0) {
        throw new Error('Monthly finance entry value must be a non-negative number');
      }
      if (!isFinanceRuleType(entry.category)) {
        throw new Error(`Invalid finance rule category: ${String(entry.category)}`);
      }
      if (!isFinanceValueMode(entry.valueMode)) {
        throw new Error(`Invalid finance value mode: ${String(entry.valueMode)}`);
      }

      const normalizedEntry: MonthlyFinanceEntry = {
        ...entry,
        monthKey,
        name: entry.name.trim(),
      };

      try {
        await repositories.finance.upsertMonthlyEntry(normalizedEntry);
        set((state) => {
          const currentList = state.monthlyEntries[monthKey] ?? EMPTY_ENTRIES;
          const index = currentList.findIndex((item) => item.id === normalizedEntry.id);
          const updatedList =
            index >= 0
              ? currentList.map((item) => (item.id === normalizedEntry.id ? normalizedEntry : item))
              : [...currentList, normalizedEntry];

          updatedList.sort((a, b) => a.sortOrder - b.sortOrder);

          return {
            monthlyEntries: {
              ...state.monthlyEntries,
              [monthKey]: updatedList,
            },
          };
        });
      } catch (err: unknown) {
        logger.error(`Failed to upsert monthly entry ${entry.id}`, err);
        throw err;
      }
    },

    async deleteMonthlyEntry(monthKey: string, id: string): Promise<void> {
      try {
        await repositories.finance.deleteMonthlyEntry(id);
        set((state) => {
          const currentList = state.monthlyEntries[monthKey] ?? [];
          return {
            monthlyEntries: {
              ...state.monthlyEntries,
              [monthKey]: currentList.filter((item) => item.id !== id),
            },
          };
        });
      } catch (err: unknown) {
        logger.error(`Failed to delete monthly entry ${id}`, err);
        throw err;
      }
    },

    async toggleEntryPaid(monthKey: string, id: string): Promise<void> {
      const currentList = get().monthlyEntries[monthKey] ?? [];
      const target = currentList.find((item) => item.id === id);
      if (!target) {
        return;
      }

      const nextPaid = !target.isPaid;
      try {
        await repositories.finance.setEntryPaid(id, nextPaid);
        set((state) => {
          const list = state.monthlyEntries[monthKey] ?? [];
          return {
            monthlyEntries: {
              ...state.monthlyEntries,
              [monthKey]: list.map((item) =>
                item.id === id ? { ...item, isPaid: nextPaid } : item,
              ),
            },
          };
        });
      } catch (err: unknown) {
        logger.error(`Failed to toggle paid status for entry ${id}`, err);
        throw err;
      }
    },

    async upsertFinanceTemplate(template: FinanceTemplate): Promise<void> {
      if (!isPaycheckSlot(template.paycheckSlot)) throw new RangeError('Invalid paycheck slot');
      if (!template.name || template.name.trim().length === 0) {
        throw new Error('Finance template name cannot be empty');
      }
      if (!Number.isFinite(template.value) || template.value < 0) {
        throw new Error('Finance template value must be a non-negative number');
      }
      if (!isFinanceRuleType(template.category)) {
        throw new Error(`Invalid finance rule category: ${String(template.category)}`);
      }
      if (!isFinanceValueMode(template.valueMode)) {
        throw new Error(`Invalid finance value mode: ${String(template.valueMode)}`);
      }

      const normalizedTemplate: FinanceTemplate = {
        ...template,
        name: template.name.trim(),
      };

      try {
        await repositories.finance.upsertTemplate(normalizedTemplate);
        set((state) => {
          const index = state.templates.findIndex((item) => item.id === normalizedTemplate.id);
          const updatedList =
            index >= 0
              ? state.templates.map((item) =>
                  item.id === normalizedTemplate.id ? normalizedTemplate : item,
                )
              : [...state.templates, normalizedTemplate];

          updatedList.sort((a, b) => a.sortOrder - b.sortOrder);
          return { templates: updatedList };
        });
      } catch (err: unknown) {
        logger.error(`Failed to upsert finance template ${template.id}`, err);
        throw err;
      }
    },

    async deleteFinanceTemplate(id: string): Promise<void> {
      try {
        await repositories.finance.deleteTemplate(id);
        set((state) => ({
          templates: state.templates.filter((item) => item.id !== id),
        }));
      } catch (err: unknown) {
        logger.error(`Failed to delete finance template ${id}`, err);
        throw err;
      }
    },

    async copyStructureFromMonth(sourceMonthKey: string, targetMonthKey: string): Promise<void> {
      await serialize(async () => {
        if (!isLocalDate(targetMonthKey + '-01')) throw new RangeError('Invalid target month');
        const source = await readConfig(sourceMonthKey);
        const entries =
          get().monthlyEntries[sourceMonthKey] ??
          (await repositories.finance.getMonthlyEntries(sourceMonthKey));
        const cloned = cloneMonthFinanceStructure(entries, targetMonthKey, createId, source);
        await repositories.finance.replaceMonthStructure(cloned.config, cloned.entries);
        publish(cloned.config, cloned.entries);
      });
    },

    async applyDefaultTemplatesToMonth(monthKey): Promise<void> {
      await serialize(async () => {
        const current = await readConfig(monthKey);
        const templates = await repositories.finance.getTemplates({ includeInactive: true });
        const source = templates.length
          ? templates
          : DEFAULT_FINANCE_TEMPLATES.map((template, index) => ({
              ...template,
              id: 'default-tpl-' + (index + 1),
            }));
        const entries = populateMonthFromTemplates(source, monthKey, createId);
        const overrides = Object.fromEntries(
          Object.entries(current.periodOverridesByKey ?? {}).map(
            ([key, override]) => [key, { ...override, manualGrossOverride: null }] as const,
          ),
        );
        const config = { ...current, manualGrossOverride: null, periodOverridesByKey: overrides };
        await repositories.finance.replaceMonthStructure(config, entries);
        publish(config, entries);
      });
    },

    resetMonthToDefaultTemplates(monthKey): Promise<void> {
      return get().applyDefaultTemplatesToMonth(monthKey);
    },

    async getConfiguredMonths(): Promise<string[]> {
      try {
        return await repositories.finance.getConfiguredMonths();
      } catch (err: unknown) {
        logger.error('Failed to get configured months', err);
        return Object.keys(get().monthlyEntries);
      }
    },
  };
});

export const selectPayCycleProfile = (state: FinanceState): PayCycleProfile =>
  state.payCycleProfile;

export const selectFinanceTemplates = (state: FinanceState): FinanceTemplate[] => state.templates;

export const selectMonthlyConfig =
  (monthKey: string) =>
  (state: FinanceState): MonthlyFinanceConfig | undefined =>
    state.monthlyConfigs[monthKey];

const EMPTY_ENTRIES: MonthlyFinanceEntry[] = [];

export const selectMonthlyEntries =
  (monthKey: string) =>
  (state: FinanceState): MonthlyFinanceEntry[] =>
    state.monthlyEntries[monthKey] ?? [];

export const selectFinanceStatus = (state: FinanceState): StoreStatus => state.status;

export const selectFinanceError = (state: FinanceState): string | null => state.error;
