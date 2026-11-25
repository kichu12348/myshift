import {
  useFinanceStore,
  selectFinanceStatus,
  selectMonthlyConfig,
  selectMonthlyEntries,
  selectPayCycleProfile,
} from '../useFinanceStore';
import type {
  FinanceRepository,
  FinanceTemplate,
  MonthlyFinanceConfig,
  MonthlyFinanceEntry,
  PayCycleProfile,
} from '@/domain';
import { DEFAULT_PAY_CYCLE_PROFILE } from '@/domain';

const mockGetPayCycleProfile = jest.fn<Promise<PayCycleProfile>, []>();
const mockSavePayCycleProfile = jest.fn<Promise<void>, [profile: PayCycleProfile]>();
const mockGetMonthlyConfig = jest.fn<Promise<MonthlyFinanceConfig | null>, [monthKey: string]>();
const mockUpsertMonthlyConfig = jest.fn<Promise<void>, [config: MonthlyFinanceConfig]>();
const mockReplaceMonthStructure = jest.fn<
  Promise<void>,
  [MonthlyFinanceConfig, readonly MonthlyFinanceEntry[]]
>();
const mockGetMonthlyEntries = jest.fn<Promise<MonthlyFinanceEntry[]>, [monthKey: string]>();
const mockUpsertMonthlyEntry = jest.fn<Promise<void>, [entry: MonthlyFinanceEntry]>();
const mockDeleteMonthlyEntry = jest.fn<Promise<void>, [id: string]>();
const mockSetEntryPaid = jest.fn<Promise<void>, [id: string, isPaid: boolean]>();
const mockInsertMonthlyEntries = jest.fn<
  Promise<void>,
  [entries: ReadonlyArray<MonthlyFinanceEntry>]
>();
const mockGetAllConfigs = jest.fn<Promise<MonthlyFinanceConfig[]>, []>();
const mockGetAllEntries = jest.fn<Promise<MonthlyFinanceEntry[]>, []>();
const mockInsertManyTemplates = jest.fn<
  Promise<void>,
  [templates: ReadonlyArray<FinanceTemplate>]
>();
const mockInsertManyConfigs = jest.fn<
  Promise<void>,
  [configs: ReadonlyArray<MonthlyFinanceConfig>]
>();
const mockDeleteAll = jest.fn<Promise<void>, []>();
const mockGetTemplates = jest.fn<
  Promise<FinanceTemplate[]>,
  [options?: { readonly includeInactive?: boolean }]
>();
const mockUpsertTemplate = jest.fn<Promise<void>, [template: FinanceTemplate]>();
const mockDeleteTemplate = jest.fn<Promise<void>, [id: string]>();
const mockGetConfiguredMonths = jest.fn<Promise<string[]>, []>();

jest.mock('@/db', () => ({
  repositories: {
    finance: {
      getPayCycleProfile: () => mockGetPayCycleProfile(),
      savePayCycleProfile: (profile: PayCycleProfile) => mockSavePayCycleProfile(profile),
      replaceMonthStructure: (
        config: MonthlyFinanceConfig,
        entries: readonly MonthlyFinanceEntry[],
      ) => mockReplaceMonthStructure(config, entries),
      getMonthlyConfig: (monthKey: string) => mockGetMonthlyConfig(monthKey),
      upsertMonthlyConfig: (config: MonthlyFinanceConfig) => mockUpsertMonthlyConfig(config),
      getAllConfigs: () => mockGetAllConfigs(),
      getMonthlyEntries: (monthKey: string) => mockGetMonthlyEntries(monthKey),
      getAllEntries: () => mockGetAllEntries(),
      upsertMonthlyEntry: (entry: MonthlyFinanceEntry) => mockUpsertMonthlyEntry(entry),
      deleteMonthlyEntry: (id: string) => mockDeleteMonthlyEntry(id),
      setEntryPaid: (id: string, isPaid: boolean) => mockSetEntryPaid(id, isPaid),
      insertMonthlyEntries: (entries: ReadonlyArray<MonthlyFinanceEntry>) =>
        mockInsertMonthlyEntries(entries),
      getTemplates: (options?: { readonly includeInactive?: boolean }) => mockGetTemplates(options),
      upsertTemplate: (template: FinanceTemplate) => mockUpsertTemplate(template),
      insertManyTemplates: (templates: ReadonlyArray<FinanceTemplate>) =>
        mockInsertManyTemplates(templates),
      insertManyConfigs: (configs: ReadonlyArray<MonthlyFinanceConfig>) =>
        mockInsertManyConfigs(configs),
      deleteTemplate: (id: string) => mockDeleteTemplate(id),
      deleteAll: () => mockDeleteAll(),
      getConfiguredMonths: () => mockGetConfiguredMonths(),
    } satisfies FinanceRepository,
  },
}));

describe('useFinanceStore', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    useFinanceStore.getState().reset();
    mockGetMonthlyConfig.mockResolvedValue(null);
    useFinanceStore.setState({
      payCycleProfile: DEFAULT_PAY_CYCLE_PROFILE,
      templates: [],
      monthlyConfigs: {},
      monthlyEntries: {},
      status: 'idle',
      error: null,
    });
  });

  describe('paycheck settings and overrides', () => {
    const month = '2026-11';
    const key = month + ':p2';
    const config: MonthlyFinanceConfig = {
      monthKey: month,
      payFrequency: 'biweekly',
      anchorPaydayDate: '2026-11-06',
      weeklyOvertimeThresholdHours: 35,
      overtimeMultiplier: 2,
      manualGrossOverride: 1000,
      customStartDate: null,
      customEndDate: null,
      notes: 'Saved',
      periodOverridesByKey: { [key]: { manualGrossOverride: 900, startDate: '2026-11-08' } },
    };

    it('loads persisted settings, preserves an explicit filter on refresh and supports clearing one field', async () => {
      mockGetMonthlyConfig.mockResolvedValue(config);
      mockGetMonthlyEntries.mockResolvedValue([]);
      const actions = useFinanceStore.getState();
      await actions.loadMonthData(month);
      expect(useFinanceStore.getState().activePaycheckFilter).toBe(1);
      actions.setActivePaycheckFilter('all');
      await actions.loadMonthData(month);
      expect(useFinanceStore.getState().activePaycheckFilter).toBe('all');
      await Promise.all([
        actions.setPayPeriodOverride(key, { manualGrossOverride: null }),
        actions.setPayPeriodOverride(key, { paydayDate: '2026-11-19' }),
      ]);
      expect(useFinanceStore.getState().periodOverridesByKey[key]).toEqual({
        startDate: '2026-11-08',
        manualGrossOverride: null,
        paydayDate: '2026-11-19',
      });
      expect(mockUpsertMonthlyConfig).toHaveBeenLastCalledWith(
        expect.objectContaining({
          notes: 'Saved',
          periodOverridesByKey: useFinanceStore.getState().periodOverridesByKey,
        }),
      );
    });

    it('updates a saved month even before load and selects the first check for the new cycle', async () => {
      mockGetMonthlyConfig.mockResolvedValue({ ...config, payFrequency: 'monthly' });
      await useFinanceStore
        .getState()
        .updatePayCycleSettings(month, { payFrequency: 'semimonthly' });
      expect(useFinanceStore.getState().monthlyConfigs[month]).toEqual({
        ...config,
        payFrequency: 'semimonthly',
      });
      expect(useFinanceStore.getState().activePaycheckFilter).toBe(1);
    });

    it('rejects invalid configs, nonexistent checks and backwards effective ranges before writing', async () => {
      const actions = useFinanceStore.getState();
      await expect(
        actions.updatePayCycleSettings(month, { payFrequency: 'biweekly' }),
      ).rejects.toThrow();
      mockGetMonthlyConfig.mockResolvedValue(config);
      await expect(
        actions.updatePayCycleSettings(month, { weeklyOvertimeThresholdHours: -1 }),
      ).rejects.toThrow();
      await expect(
        actions.setPayPeriodOverride(month + ':p3', { manualGrossOverride: 0 }),
      ).rejects.toThrow();
      await expect(actions.setPayPeriodOverride(key, { endDate: '2026-11-01' })).rejects.toThrow();
      await expect(
        actions.setPayPeriodOverride(key, { manualGrossOverride: NaN }),
      ).rejects.toThrow();
      await expect(actions.setPayPeriodOverride('invalid', {})).rejects.toThrow();
      expect(mockUpsertMonthlyConfig).not.toHaveBeenCalled();
    });

    it('leaves state intact after write failures and permits a retry', async () => {
      mockGetMonthlyConfig.mockResolvedValue(config);
      const before = useFinanceStore.getState();
      mockUpsertMonthlyConfig.mockRejectedValueOnce(new Error('write failed'));
      await expect(before.setPayPeriodOverride(key, { manualGrossOverride: 0 })).rejects.toThrow(
        'write failed',
      );
      expect(useFinanceStore.getState()).toBe(before);
      mockUpsertMonthlyConfig.mockRejectedValueOnce(new Error('write failed'));
      await expect(
        before.updatePayCycleSettings(month, { overtimeMultiplier: 3 }),
      ).rejects.toThrow();
      expect(useFinanceStore.getState()).toBe(before);
      await before.setPayPeriodOverride(key, { manualGrossOverride: 0 });
      expect(useFinanceStore.getState().periodOverridesByKey[key]?.manualGrossOverride).toBe(0);
    });

    it('replaces a budget atomically, preserving cycle settings and slots and clearing manual amounts', async () => {
      const actions = useFinanceStore.getState();
      mockGetMonthlyConfig.mockResolvedValue(config);
      mockGetTemplates.mockResolvedValue([]);
      mockReplaceMonthStructure.mockRejectedValueOnce(new Error('replace failed'));
      await expect(actions.applyDefaultTemplatesToMonth(month)).rejects.toThrow();
      expect(useFinanceStore.getState()).toBe(actions);
      await actions.applyDefaultTemplatesToMonth(month);
      const active = useFinanceStore.getState();
      expect(active.monthlyEntries[month]?.map((e) => e.paycheckSlot)).toEqual([0, 1, 2, 2, 2, 1]);
      expect(active.monthlyConfigs[month]).toMatchObject({
        ...config,
        manualGrossOverride: null,
        periodOverridesByKey: { [key]: { startDate: '2026-11-08', manualGrossOverride: null } },
      });
      await actions.copyStructureFromMonth(month, '2026-12');
      const copied = useFinanceStore.getState();
      expect(copied.monthlyEntries['2026-12']?.map((e) => e.paycheckSlot)).toEqual([
        0, 1, 2, 2, 2, 1,
      ]);
      expect(copied.monthlyConfigs['2026-12']).toMatchObject({
        payFrequency: 'biweekly',
        anchorPaydayDate: '2026-11-06',
        weeklyOvertimeThresholdHours: 35,
        overtimeMultiplier: 2,
        manualGrossOverride: null,
      });
      expect(copied.periodOverridesByKey['2026-12:p2']).toBeUndefined();
    });

    it('ignores a stale month load and reports a repository read failure in state', async () => {
      let finish: (value: MonthlyFinanceConfig) => void = () => {
        throw new Error('Missing pending load');
      };
      mockGetMonthlyConfig.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      );
      mockGetMonthlyEntries.mockResolvedValue([]);
      const actions = useFinanceStore.getState();
      const stale = actions.loadMonthData(month);
      await actions.loadMonthData('2026-12');
      finish(config);
      await stale;
      expect(useFinanceStore.getState().periodOverridesByKey).toEqual({});
      expect(useFinanceStore.getState().monthlyConfigs[month]).toBeUndefined();
      mockGetMonthlyConfig.mockRejectedValueOnce(new Error('read failed'));
      await actions.loadMonthData(month);
      expect(useFinanceStore.getState()).toMatchObject({ status: 'error', error: 'read failed' });
    });
  });

  describe('payCycleProfile actions', () => {
    it('loads pay cycle profile and updates status to ready', async () => {
      const profile: PayCycleProfile = {
        isConfigured: true,
        paydayDayOfMonth: 25,
        anchorPaydayDate: '2026-11-25',
        cycleLengthUnit: 'financial-month',
        cycleLengthDays: 28,
      };

      mockGetPayCycleProfile.mockResolvedValueOnce(profile);

      await useFinanceStore.getState().loadPayCycleProfile();

      const state = useFinanceStore.getState();
      expect(selectFinanceStatus(state)).toBe('ready');
      expect(selectPayCycleProfile(state)).toEqual(profile);
    });

    it('sets status to error when loading pay cycle profile fails', async () => {
      mockGetPayCycleProfile.mockRejectedValueOnce(new Error('DB read error'));

      await useFinanceStore.getState().loadPayCycleProfile();

      const state = useFinanceStore.getState();
      expect(state.status).toBe('error');
      expect(state.error).toBe('DB read error');
    });

    it('saves valid pay cycle profile and persists to repository', async () => {
      const profile: PayCycleProfile = {
        isConfigured: true,
        paydayDayOfMonth: 15,
        anchorPaydayDate: '2026-11-15',
        cycleLengthUnit: 'days',
        cycleLengthDays: 14,
      };

      mockSavePayCycleProfile.mockResolvedValueOnce(undefined);

      await useFinanceStore.getState().savePayCycleProfile(profile);

      expect(mockSavePayCycleProfile).toHaveBeenCalledWith(profile);
      expect(useFinanceStore.getState().payCycleProfile).toEqual(profile);
    });

    it('rejects invalid paydayDayOfMonth or cycleLengthDays', async () => {
      await expect(
        useFinanceStore.getState().savePayCycleProfile({
          isConfigured: true,
          paydayDayOfMonth: 32, // invalid
          anchorPaydayDate: '',
          cycleLengthUnit: 'financial-month',
          cycleLengthDays: 28,
        }),
      ).rejects.toThrow('paydayDayOfMonth must be between 1 and 31');

      await expect(
        useFinanceStore.getState().savePayCycleProfile({
          isConfigured: true,
          paydayDayOfMonth: 25,
          anchorPaydayDate: '',
          cycleLengthUnit: 'days',
          cycleLengthDays: 0, // invalid
        }),
      ).rejects.toThrow('cycleLengthDays must be at least 1');
    });
  });

  describe('monthDateRangeOverride actions', () => {
    it('sets date range override and notifies repository', async () => {
      mockUpsertMonthlyConfig.mockResolvedValueOnce(undefined);

      await useFinanceStore
        .getState()
        .setMonthDateRangeOverride('2026-11', '2026-10-20', '2026-11-20');

      expect(mockUpsertMonthlyConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          monthKey: '2026-11',
          customStartDate: '2026-10-20',
          customEndDate: '2026-11-20',
        }),
      );

      const config = selectMonthlyConfig('2026-11')(useFinanceStore.getState());
      expect(config?.customStartDate).toBe('2026-10-20');
      expect(config?.customEndDate).toBe('2026-11-20');
    });

    it('resets date range override back to null', async () => {
      mockUpsertMonthlyConfig.mockResolvedValueOnce(undefined);

      await useFinanceStore.getState().setMonthDateRangeOverride('2026-11', null, null);

      const config = selectMonthlyConfig('2026-11')(useFinanceStore.getState());
      expect(config?.customStartDate).toBeNull();
      expect(config?.customEndDate).toBeNull();
    });

    it('rejects invalid date range where startDate is after endDate', async () => {
      await expect(
        useFinanceStore.getState().setMonthDateRangeOverride('2026-11', '2026-11-25', '2026-10-25'),
      ).rejects.toThrow('cannot be after');
    });

    it('sets pay period dates via setPayPeriodDates', async () => {
      mockUpsertMonthlyConfig.mockResolvedValueOnce(undefined);

      await useFinanceStore.getState().setPayPeriodDates('2026-11', '2026-10-26', '2026-11-25');

      expect(mockUpsertMonthlyConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          monthKey: '2026-11',
          periodStartDate: '2026-10-26',
          periodEndDate: '2026-11-25',
          customStartDate: '2026-10-26',
          customEndDate: '2026-11-25',
        }),
      );

      const config = selectMonthlyConfig('2026-11')(useFinanceStore.getState());
      expect(config?.periodStartDate).toBe('2026-10-26');
      expect(config?.periodEndDate).toBe('2026-11-25');
    });
  });

  describe('manualGrossOverride actions', () => {
    it('sets manual gross override and resets with null', async () => {
      mockUpsertMonthlyConfig.mockResolvedValueOnce(undefined);

      await useFinanceStore.getState().setManualGrossOverride('2026-11', 4500);

      let config = selectMonthlyConfig('2026-11')(useFinanceStore.getState());
      expect(config?.manualGrossOverride).toBe(4500);

      mockUpsertMonthlyConfig.mockResolvedValueOnce(undefined);
      await useFinanceStore.getState().setManualGrossOverride('2026-11', null);

      config = selectMonthlyConfig('2026-11')(useFinanceStore.getState());
      expect(config?.manualGrossOverride).toBeNull();
    });

    it('rejects negative manual gross override', async () => {
      await expect(
        useFinanceStore.getState().setManualGrossOverride('2026-11', -100),
      ).rejects.toThrow('manualGrossOverride must be null or a non-negative number');
    });
  });

  describe('monthlyEntry actions', () => {
    const sampleEntry: MonthlyFinanceEntry = {
      id: 'entry-1',
      monthKey: '2026-11',
      templateId: null,
      name: 'Rent',
      category: 'expense',
      valueMode: 'fixed',
      value: 1200,
      icon: 'home',
      color: '#F97316',
      paycheckSlot: 1,
      sortOrder: 1,
      isPaid: false,
    };

    it('upserts a monthly entry', async () => {
      mockUpsertMonthlyEntry.mockResolvedValueOnce(undefined);

      await useFinanceStore.getState().upsertMonthlyEntry('2026-11', sampleEntry);

      expect(mockUpsertMonthlyEntry).toHaveBeenCalledWith(sampleEntry);
      const entries = selectMonthlyEntries('2026-11')(useFinanceStore.getState());
      expect(entries).toHaveLength(1);
      expect(entries[0]).toEqual(sampleEntry);
    });

    it('toggles entry paid status', async () => {
      useFinanceStore.setState({
        monthlyEntries: {
          '2026-11': [sampleEntry],
        },
      });

      mockSetEntryPaid.mockResolvedValueOnce(undefined);

      await useFinanceStore.getState().toggleEntryPaid('2026-11', 'entry-1');

      expect(mockSetEntryPaid).toHaveBeenCalledWith('entry-1', true);
      const entries = selectMonthlyEntries('2026-11')(useFinanceStore.getState());
      expect(entries[0]?.isPaid).toBe(true);
    });

    it('deletes monthly entry', async () => {
      useFinanceStore.setState({
        monthlyEntries: {
          '2026-11': [sampleEntry],
        },
      });

      mockDeleteMonthlyEntry.mockResolvedValueOnce(undefined);

      await useFinanceStore.getState().deleteMonthlyEntry('2026-11', 'entry-1');

      expect(mockDeleteMonthlyEntry).toHaveBeenCalledWith('entry-1');
      const entries = selectMonthlyEntries('2026-11')(useFinanceStore.getState());
      expect(entries).toHaveLength(0);
    });
  });

  describe('financeTemplate actions', () => {
    const template: FinanceTemplate = {
      id: 'tpl-1',
      name: 'Savings 10%',
      category: 'savings',
      valueMode: 'percentage',
      value: 10,
      icon: 'archive',
      color: '#10B981',
      paycheckSlot: 1,
      sortOrder: 1,
      isActive: true,
    };

    it('upserts finance template and deletes it', async () => {
      mockUpsertTemplate.mockResolvedValueOnce(undefined);

      await useFinanceStore.getState().upsertFinanceTemplate(template);

      expect(mockUpsertTemplate).toHaveBeenCalledWith(template);
      expect(useFinanceStore.getState().templates).toContainEqual(template);

      mockDeleteTemplate.mockResolvedValueOnce(undefined);
      await useFinanceStore.getState().deleteFinanceTemplate('tpl-1');

      expect(mockDeleteTemplate).toHaveBeenCalledWith('tpl-1');
      expect(useFinanceStore.getState().templates).toHaveLength(0);
    });
  });

  describe('copyStructureFromMonth', () => {
    it('clones structure into target month with clean overrides and unpaid status', async () => {
      const sourceEntry: MonthlyFinanceEntry = {
        id: 'source-1',
        monthKey: '2026-10',
        templateId: null,
        name: 'Rent',
        category: 'expense',
        valueMode: 'fixed',
        value: 1500,
        icon: 'home',
        color: '#F97316',
        paycheckSlot: 1,
        sortOrder: 1,
        isPaid: true,
      };

      useFinanceStore.setState({
        monthlyEntries: {
          '2026-10': [sourceEntry],
        },
      });

      mockUpsertMonthlyConfig.mockResolvedValueOnce(undefined);
      mockInsertMonthlyEntries.mockResolvedValueOnce(undefined);

      await useFinanceStore.getState().copyStructureFromMonth('2026-10', '2026-11');

      expect(mockReplaceMonthStructure).toHaveBeenCalledWith(
        expect.objectContaining({
          monthKey: '2026-11',
          customStartDate: null,
          customEndDate: null,
          manualGrossOverride: null,
        }),
        expect.arrayContaining([expect.objectContaining({ paycheckSlot: 1 })]),
      );

      const targetEntries = selectMonthlyEntries('2026-11')(useFinanceStore.getState());
      expect(targetEntries).toHaveLength(1);
      expect(targetEntries[0]?.name).toBe('Rent');
      expect(targetEntries[0]?.monthKey).toBe('2026-11');
      expect(targetEntries[0]?.isPaid).toBe(false);
      expect(targetEntries[0]?.id).not.toBe('source-1');
    });

    it('resets month to default templates and loads configured months', async () => {
      mockGetTemplates.mockResolvedValueOnce([]);
      mockInsertMonthlyEntries.mockResolvedValueOnce(undefined);
      mockGetConfiguredMonths.mockResolvedValueOnce(['2026-11', '2026-10']);

      await useFinanceStore.getState().resetMonthToDefaultTemplates('2026-11');

      const entries = selectMonthlyEntries('2026-11')(useFinanceStore.getState());
      expect(entries.length).toBe(6);
      expect(mockReplaceMonthStructure).toHaveBeenCalledWith(
        expect.objectContaining({ monthKey: '2026-11' }),
        entries,
      );

      const months = await useFinanceStore.getState().getConfiguredMonths();
      expect(months).toEqual(['2026-11', '2026-10']);
    });

    it('resets store state to initial defaults', () => {
      useFinanceStore.setState({
        monthlyConfigs: {
          '2026-11': {
            monthKey: '2026-11',
            customStartDate: null,
            customEndDate: null,
            manualGrossOverride: null,
            notes: 'Test',
          },
        },
        monthlyEntries: {
          '2026-11': [],
        },
        error: 'Some error',
        status: 'error',
      });

      useFinanceStore.getState().reset();

      const state = useFinanceStore.getState();
      expect(state.monthlyConfigs).toEqual({});
      expect(state.monthlyEntries).toEqual({});
      expect(state.error).toBeNull();
      expect(state.status).toBe('idle');
      expect(state.payCycleProfile).toEqual(DEFAULT_PAY_CYCLE_PROFILE);
    });
  });
});
