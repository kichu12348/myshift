import { DEFAULT_FINANCE_TEMPLATES } from '@/constants/financeTemplates';
import {
  DEFAULT_PAY_CYCLE_PROFILE,
  generatePayPeriodsForMonth,
  computePaycheckWaterfall,
  computeMonthAggregateWaterfall,
  type PaycheckWaterfallOptions,
  type PayPeriodWindow,
  cloneMonthFinanceStructure,
  computeMonthlyWaterfall,
  computePayPeriodShiftEarnings,
  isFinanceRuleType,
  isFinanceValueMode,
  isPayCycleLengthUnit,
  populateMonthFromTemplates,
  resolvePayPeriodDates,
  resolvePayPeriodWindow,
  type FinanceTemplate,
  type MonthlyFinanceConfig,
  type MonthlyFinanceEntry,
  type PayCycleProfile,
} from '../finance';
import type { LocalDate } from '../types';
import type { ResolvedShift } from '../types/resolvedShift';
import type { ShiftTemplate } from '../types/template';

describe('domain/finance', () => {
  describe('resolvePayPeriodDates', () => {
    it('uses explicit periodStartDate and periodEndDate when set', () => {
      const config: MonthlyFinanceConfig = {
        monthKey: '2026-11',
        customStartDate: null,
        customEndDate: null,
        periodStartDate: '2026-10-26',
        periodEndDate: '2026-11-25',
        manualGrossOverride: null,
        notes: '',
      };

      const result = resolvePayPeriodDates('2026-11', config);
      expect(result.startDate).toBe('2026-10-26');
      expect(result.endDate).toBe('2026-11-25');
    });

    it('swaps dates if periodStartDate is after periodEndDate', () => {
      const config: MonthlyFinanceConfig = {
        monthKey: '2026-11',
        customStartDate: null,
        customEndDate: null,
        periodStartDate: '2026-11-25',
        periodEndDate: '2026-10-26',
        manualGrossOverride: null,
        notes: '',
      };

      const result = resolvePayPeriodDates('2026-11', config);
      expect(result.startDate).toBe('2026-10-26');
      expect(result.endDate).toBe('2026-11-25');
    });

    it('defaults to first day and last day of monthKey when config is omitted or empty', () => {
      const resultNov = resolvePayPeriodDates('2026-11');
      expect(resultNov.startDate).toBe('2026-11-01');
      expect(resultNov.endDate).toBe('2026-11-30');

      const resultFeb = resolvePayPeriodDates('2026-02', null);
      expect(resultFeb.startDate).toBe('2026-02-01');
      expect(resultFeb.endDate).toBe('2026-02-28');
    });
  });
  describe('resolvePayPeriodWindow', () => {
    it('computes automatic 1-financial-month window for payday 25 in 2026-11 (2026-10-26 to 2026-11-25)', () => {
      const profile: PayCycleProfile = {
        isConfigured: true,
        paydayDayOfMonth: 25,
        anchorPaydayDate: '2026-11-25',
        cycleLengthUnit: 'financial-month',
        cycleLengthDays: 28,
      };

      const result = resolvePayPeriodWindow('2026-11', profile);

      expect(result.guessedStartDate).toBe('2026-10-26');
      expect(result.guessedEndDate).toBe('2026-11-25');
      expect(result.effectiveStartDate).toBe('2026-10-26');
      expect(result.effectiveEndDate).toBe('2026-11-25');
      expect(result.isDateRangeCustomized).toBe(false);
    });

    it('computes automatic 1-financial-month window when payday is 31 (spans 1st to last day of month)', () => {
      const profile: PayCycleProfile = {
        isConfigured: true,
        paydayDayOfMonth: 31,
        anchorPaydayDate: '',
        cycleLengthUnit: 'financial-month',
        cycleLengthDays: 28,
      };

      // In November (30 days), clamped payday is 30th.
      // In October (31 days), clamped payday is 31st.
      // Previous payday + 1 = 2026-11-01.
      const result = resolvePayPeriodWindow('2026-11', profile);

      expect(result.guessedStartDate).toBe('2026-11-01');
      expect(result.guessedEndDate).toBe('2026-11-30');
      expect(result.effectiveStartDate).toBe('2026-11-01');
      expect(result.effectiveEndDate).toBe('2026-11-30');
      expect(result.isDateRangeCustomized).toBe(false);
    });

    it('clamps payday correctly for February (non-leap year 2026)', () => {
      const profile: PayCycleProfile = {
        isConfigured: true,
        paydayDayOfMonth: 30,
        anchorPaydayDate: '',
        cycleLengthUnit: 'financial-month',
        cycleLengthDays: 28,
      };

      // In 2026-03, clamped payday is 30th.
      // In 2026-02 (28 days), clamped payday is 28th.
      // Previous payday + 1 = 2026-03-01.
      const result = resolvePayPeriodWindow('2026-03', profile);

      expect(result.guessedStartDate).toBe('2026-03-01');
      expect(result.guessedEndDate).toBe('2026-03-30');
    });

    it('computes automatic N-days cycle window projected from anchorPaydayDate', () => {
      const profile: PayCycleProfile = {
        isConfigured: true,
        paydayDayOfMonth: 25,
        anchorPaydayDate: '2026-10-28',
        cycleLengthUnit: 'days',
        cycleLengthDays: 28,
      };

      // 2026-10-28 + 28 days = 2026-11-25.
      // Guessed start date = addDays(2026-11-25, -27) = 2026-10-29.
      const result = resolvePayPeriodWindow('2026-11', profile);

      expect(result.guessedEndDate).toBe('2026-11-25');
      expect(result.guessedStartDate).toBe('2026-10-29');
      expect(result.effectiveStartDate).toBe('2026-10-29');
      expect(result.effectiveEndDate).toBe('2026-11-25');
      expect(result.isDateRangeCustomized).toBe(false);
    });

    it('applies manual customStartDate and customEndDate overrides', () => {
      const profile: PayCycleProfile = {
        isConfigured: true,
        paydayDayOfMonth: 25,
        anchorPaydayDate: '',
        cycleLengthUnit: 'financial-month',
        cycleLengthDays: 28,
      };

      const config: MonthlyFinanceConfig = {
        monthKey: '2026-11',
        customStartDate: '2026-10-20',
        customEndDate: '2026-11-20',
        manualGrossOverride: null,
        notes: 'Adjusted for early holiday payroll',
      };

      const result = resolvePayPeriodWindow('2026-11', profile, config);

      expect(result.guessedStartDate).toBe('2026-10-26');
      expect(result.guessedEndDate).toBe('2026-11-25');
      expect(result.effectiveStartDate).toBe('2026-10-20');
      expect(result.effectiveEndDate).toBe('2026-11-20');
      expect(result.isDateRangeCustomized).toBe(true);
    });

    it('resets back to automatic guess when custom overrides are null', () => {
      const profile: PayCycleProfile = {
        isConfigured: true,
        paydayDayOfMonth: 25,
        anchorPaydayDate: '',
        cycleLengthUnit: 'financial-month',
        cycleLengthDays: 28,
      };

      const config: MonthlyFinanceConfig = {
        monthKey: '2026-11',
        customStartDate: null,
        customEndDate: null,
        manualGrossOverride: null,
        notes: '',
      };

      const result = resolvePayPeriodWindow('2026-11', profile, config);

      expect(result.effectiveStartDate).toBe('2026-10-26');
      expect(result.effectiveEndDate).toBe('2026-11-25');
      expect(result.isDateRangeCustomized).toBe(false);
    });
  });

  describe('computePayPeriodShiftEarnings', () => {
    const dayTemplate: ShiftTemplate = {
      id: 'template-day',
      name: 'Day',
      icon: 'sun',
      color: '#5B7DB1',
      startTime: '07:00',
      endTime: '19:00',
      breakMinutes: 60,
      hourlyRate: 35,
      isOff: false,
      reminderOverride: null,
      archivedAt: null,
    };

    const templatesById = new Map<string, ShiftTemplate>([[dayTemplate.id, dayTemplate]]);

    it('computes earnings from shifts within the pay period window', () => {
      // 12-hour shift with 1 hour break = 11 net hours (660 minutes) @ $35/hr = $385.00
      const shift1: ResolvedShift = {
        id: 'shift-1',
        date: '2026-11-05',
        templateId: 'template-day',
        name: 'Day',
        icon: 'sun',
        color: '#5B7DB1',
        isOff: false,
        startsAt: new Date(2026, 10, 5, 7, 0).getTime(),
        endsAt: new Date(2026, 10, 5, 19, 0).getTime(),
        breakMinutes: 60,
        notes: '',
        rotationId: null,
        reminderOverride: null,
        origin: 'manual',
      };

      const shift2: ResolvedShift = {
        id: 'shift-2',
        date: '2026-11-10',
        templateId: 'template-day',
        name: 'Day',
        icon: 'sun',
        color: '#5B7DB1',
        isOff: false,
        startsAt: new Date(2026, 10, 10, 7, 0).getTime(),
        endsAt: new Date(2026, 10, 10, 19, 0).getTime(),
        breakMinutes: 60,
        notes: '',
        rotationId: null,
        reminderOverride: null,
        origin: 'manual',
      };

      // Shift outside the window
      const shiftOutside: ResolvedShift = {
        id: 'shift-outside',
        date: '2026-11-28',
        templateId: 'template-day',
        name: 'Day',
        icon: 'sun',
        color: '#5B7DB1',
        isOff: false,
        startsAt: new Date(2026, 10, 28, 7, 0).getTime(),
        endsAt: new Date(2026, 10, 28, 19, 0).getTime(),
        breakMinutes: 60,
        notes: '',
        rotationId: null,
        reminderOverride: null,
        origin: 'manual',
      };

      const earnings = computePayPeriodShiftEarnings({
        shifts: [shift1, shift2, shiftOutside],
        templatesById,
        effectiveStartDate: '2026-10-26',
        effectiveEndDate: '2026-11-25',
      });

      expect(earnings.workingShiftCount).toBe(2);
      expect(earnings.totalNetMinutes).toBe(1320); // 22 hours
      expect(earnings.autoGrossPay).toBe(770);
      expect(earnings.effectiveGrossPay).toBe(770);
      expect(earnings.isManualGrossOverride).toBe(false);
    });

    it('honors manualGrossOverride over autoGrossPay', () => {
      const shift1: ResolvedShift = {
        id: 'shift-1',
        date: '2026-11-05',
        templateId: 'template-day',
        name: 'Day',
        icon: 'sun',
        color: '#5B7DB1',
        isOff: false,
        startsAt: new Date(2026, 10, 5, 7, 0).getTime(),
        endsAt: new Date(2026, 10, 5, 19, 0).getTime(),
        breakMinutes: 60,
        notes: '',
        rotationId: null,
        reminderOverride: null,
        origin: 'manual',
      };

      const config: MonthlyFinanceConfig = {
        monthKey: '2026-11',
        customStartDate: null,
        customEndDate: null,
        manualGrossOverride: 5000,
        notes: '',
      };

      const earnings = computePayPeriodShiftEarnings({
        shifts: [shift1],
        templatesById,
        effectiveStartDate: '2026-10-26',
        effectiveEndDate: '2026-11-25',
        config,
      });

      expect(earnings.autoGrossPay).toBe(385);
      expect(earnings.effectiveGrossPay).toBe(5000);
      expect(earnings.isManualGrossOverride).toBe(true);
    });

    it('clamps effectiveEndDate to todayDate in to-date mode', () => {
      const shift1: ResolvedShift = {
        id: 'shift-1',
        date: '2026-11-05',
        templateId: 'template-day',
        name: 'Day',
        icon: 'sun',
        color: '#5B7DB1',
        isOff: false,
        startsAt: new Date(2026, 10, 5, 7, 0).getTime(),
        endsAt: new Date(2026, 10, 5, 19, 0).getTime(),
        breakMinutes: 60,
        notes: '',
        rotationId: null,
        reminderOverride: null,
        origin: 'manual',
      };

      const shiftFuture: ResolvedShift = {
        id: 'shift-future',
        date: '2026-11-15',
        templateId: 'template-day',
        name: 'Day',
        icon: 'sun',
        color: '#5B7DB1',
        isOff: false,
        startsAt: new Date(2026, 10, 15, 7, 0).getTime(),
        endsAt: new Date(2026, 10, 15, 19, 0).getTime(),
        breakMinutes: 60,
        notes: '',
        rotationId: null,
        reminderOverride: null,
        origin: 'manual',
      };

      const earnings = computePayPeriodShiftEarnings({
        shifts: [shift1, shiftFuture],
        templatesById,
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        mode: 'to-date',
        todayDate: '2026-11-10',
      });

      expect(earnings.workingShiftCount).toBe(1);
      expect(earnings.autoGrossPay).toBe(385);
    });
  });

  describe('computeMonthlyWaterfall', () => {
    it('evaluates fixed and percentage entries, taxes first, and sequential balanceAfter', () => {
      const entries: MonthlyFinanceEntry[] = [
        {
          id: 'tax-1',
          monthKey: '2026-11',
          templateId: null,
          name: 'Federal Income Tax',
          category: 'tax',
          valueMode: 'percentage',
          value: 20, // 20% of 4000 = $800
          icon: 'shield',
          color: '#EF4444',
          paycheckSlot: 1,
          sortOrder: 1,
          isPaid: false,
        },
        {
          id: 'tax-2',
          monthKey: '2026-11',
          templateId: null,
          name: 'City Tax',
          category: 'tax',
          valueMode: 'fixed',
          value: 100, // $100 fixed
          icon: 'shield',
          color: '#EF4444',
          paycheckSlot: 1,
          sortOrder: 2,
          isPaid: false,
        },
        {
          id: 'exp-1',
          monthKey: '2026-11',
          templateId: null,
          name: 'Apartment Rent',
          category: 'expense',
          valueMode: 'fixed',
          value: 1500, // $1500 fixed
          icon: 'home',
          color: '#F97316',
          paycheckSlot: 1,
          sortOrder: 3,
          isPaid: false,
        },
        {
          id: 'rem-1',
          monthKey: '2026-11',
          templateId: null,
          name: 'Family Remittance',
          category: 'remittance',
          valueMode: 'fixed',
          value: 500, // $500 fixed
          icon: 'send',
          color: '#8a70d6',
          paycheckSlot: 1,
          sortOrder: 4,
          isPaid: false,
        },
        {
          id: 'sav-1',
          monthKey: '2026-11',
          templateId: null,
          name: 'Emergency Savings',
          category: 'savings',
          valueMode: 'percentage',
          value: 10, // 10% of 4000 = $400
          icon: 'archive',
          color: '#10B981',
          paycheckSlot: 1,
          sortOrder: 5,
          isPaid: false,
        },
      ];

      const result = computeMonthlyWaterfall({
        entries,
        effectiveGrossPay: 4000,
        workingShiftCount: 10, // $400 / shift
      });

      expect(result.effectiveGrossPay).toBe(4000);
      expect(result.totalTaxes).toBe(900); // 800 + 100
      expect(result.netTakeHomePay).toBe(3100); // 4000 - 900
      expect(result.totalExpenses).toBe(1500);
      expect(result.totalRemittances).toBe(500);
      expect(result.totalSavings).toBe(400);

      // Final remaining balance: 3100 - (1500 + 500 + 400) = 700
      expect(result.finalRemainingBalance).toBe(700);
      expect(result.isOverdrawn).toBe(false);

      // Verify non-tax waterfall items sequential running balance
      const [rentItem, remittanceItem, savingsItem] = result.waterfallItems;
      expect(rentItem).toBeDefined();
      expect(remittanceItem).toBeDefined();
      expect(savingsItem).toBeDefined();

      // Rent: balanceBefore 3100, computedAmount 1500, balanceAfter 1600
      expect(rentItem?.balanceBefore).toBe(3100);
      expect(rentItem?.computedAmount).toBe(1500);
      expect(rentItem?.balanceAfter).toBe(1600);
      expect(rentItem?.isOverdrawn).toBe(false);
      expect(rentItem?.shiftsEquivalent).toBe(3.8); // 1500 / 400 = 3.75 -> 3.8

      // Remittance: balanceBefore 1600, computedAmount 500, balanceAfter 1100
      expect(remittanceItem?.balanceBefore).toBe(1600);
      expect(remittanceItem?.computedAmount).toBe(500);
      expect(remittanceItem?.balanceAfter).toBe(1100);
      expect(remittanceItem?.isOverdrawn).toBe(false);

      // Savings: balanceBefore 1100, computedAmount 400, balanceAfter 700
      expect(savingsItem?.balanceBefore).toBe(1100);
      expect(savingsItem?.computedAmount).toBe(400);
      expect(savingsItem?.balanceAfter).toBe(700);
      expect(savingsItem?.isOverdrawn).toBe(false);
      expect(savingsItem?.effectivePercentage).toBe(10);
    });

    it('flags isOverdrawn when balance drops below 0', () => {
      const entries: MonthlyFinanceEntry[] = [
        {
          id: 'exp-big',
          monthKey: '2026-11',
          templateId: null,
          name: 'Unexpected Car Repair',
          category: 'expense',
          valueMode: 'fixed',
          value: 2000,
          icon: 'tool',
          color: '#EF4444',
          paycheckSlot: 1,
          sortOrder: 1,
          isPaid: false,
        },
      ];

      const result = computeMonthlyWaterfall({
        entries,
        effectiveGrossPay: 1500,
      });

      expect(result.netTakeHomePay).toBe(1500);
      expect(result.finalRemainingBalance).toBe(-500);
      expect(result.isOverdrawn).toBe(true);

      const [item] = result.waterfallItems;
      expect(item?.balanceBefore).toBe(1500);
      expect(item?.computedAmount).toBe(2000);
      expect(item?.balanceAfter).toBe(-500);
      expect(item?.isOverdrawn).toBe(true);
    });
  });

  describe('cloneMonthFinanceStructure', () => {
    it('clones entries into target month, resetting isPaid and generating fresh IDs', () => {
      const sourceEntries: MonthlyFinanceEntry[] = [
        {
          id: 'source-1',
          monthKey: '2026-10',
          templateId: 'tpl-rent',
          name: 'Rent',
          category: 'expense',
          valueMode: 'fixed',
          value: 1200,
          icon: 'home',
          color: '#F97316',
          paycheckSlot: 1,
          sortOrder: 1,
          isPaid: true, // Marked as paid in previous month
        },
      ];

      let idCounter = 1;
      const fakeIdGen = (): string => `new-id-${idCounter++}`;

      const { entries, config } = cloneMonthFinanceStructure(sourceEntries, '2026-11', fakeIdGen);

      expect(entries).toHaveLength(1);
      const cloned = entries[0];
      expect(cloned?.id).toBe('new-id-1');
      expect(cloned?.monthKey).toBe('2026-11');
      expect(cloned?.name).toBe('Rent');
      expect(cloned?.category).toBe('expense');
      expect(cloned?.valueMode).toBe('fixed');
      expect(cloned?.value).toBe(1200);
      expect(cloned?.isPaid).toBe(false); // Reset to false!

      expect(config.monthKey).toBe('2026-11');
      expect(config.customStartDate).toBeNull();
      expect(config.customEndDate).toBeNull();
      expect(config.manualGrossOverride).toBeNull();
    });
  });

  describe('populateMonthFromTemplates', () => {
    it('populates monthly entries from active templates with fresh IDs and unpaid status', () => {
      const templates: FinanceTemplate[] = [
        {
          id: 'tpl-1',
          name: 'Rent',
          category: 'expense',
          valueMode: 'fixed',
          value: 1200,
          icon: 'home',
          color: '#5B7DB1',
          paycheckSlot: 1,
          sortOrder: 1,
          isActive: true,
        },
        {
          id: 'tpl-2',
          name: 'Inactive Tax',
          category: 'tax',
          valueMode: 'percentage',
          value: 15,
          icon: 'percent',
          color: '#EF4444',
          paycheckSlot: 1,
          sortOrder: 2,
          isActive: false,
        },
      ];

      let counter = 0;
      const fakeIdGen = (): string => {
        counter += 1;
        return `entry-${counter}`;
      };

      const entries = populateMonthFromTemplates(templates, '2026-11', fakeIdGen);

      expect(entries).toHaveLength(1);
      const entry = entries[0];
      expect(entry?.id).toBe('entry-1');
      expect(entry?.monthKey).toBe('2026-11');
      expect(entry?.templateId).toBe('tpl-1');
      expect(entry?.name).toBe('Rent');
      expect(entry?.value).toBe(1200);
      expect(entry?.isPaid).toBe(false);
    });

    it('defines 6 default finance templates covering taxes and expenses', () => {
      expect(DEFAULT_FINANCE_TEMPLATES).toHaveLength(6);
      expect(DEFAULT_FINANCE_TEMPLATES.map((t) => t.name)).toEqual([
        'Income Tax',
        'Send Money Home',
        'Rent',
        'Utilities',
        'Food & Groceries',
        'Internet',
      ]);
    });
  });

  describe('type guards', () => {
    it('validates rule types, value modes, and cycle units', () => {
      expect(isFinanceRuleType('tax')).toBe(true);
      expect(isFinanceRuleType('expense')).toBe(true);
      expect(isFinanceRuleType('remittance')).toBe(true);
      expect(isFinanceRuleType('savings')).toBe(true);
      expect(isFinanceRuleType('bonus')).toBe(false);

      expect(isFinanceValueMode('fixed')).toBe(true);
      expect(isFinanceValueMode('percentage')).toBe(true);
      expect(isFinanceValueMode('multiplier')).toBe(false);

      expect(isPayCycleLengthUnit('financial-month')).toBe(true);
      expect(isPayCycleLengthUnit('days')).toBe(true);
      expect(isPayCycleLengthUnit('weeks')).toBe(false);

      expect(DEFAULT_PAY_CYCLE_PROFILE.isConfigured).toBe(false);
      expect(DEFAULT_PAY_CYCLE_PROFILE.paydayDayOfMonth).toBe(25);
    });
  });
});

describe('paychecks', () => {
  const anchor = '2026-11-06';
  const [novemberFirst, novemberSecond] = generatePayPeriodsForMonth('2026-11', 'biweekly', anchor);
  function required<T>(item: T | undefined): T {
    if (item === undefined) throw new Error('Expected paycheck fixture');
    return item;
  }
  const first = required(novemberFirst);
  const second = required(novemberSecond);

  it('includes cross-month work and finds two or three paydays on either side of the anchor', () => {
    expect([first, second].map((p) => [p.periodKey, p.startDate, p.endDate, p.paydayDate])).toEqual(
      [
        ['2026-11:p1', '2026-10-24', '2026-11-06', '2026-11-06'],
        ['2026-11:p2', '2026-11-07', '2026-11-20', '2026-11-20'],
      ],
    );
    for (const knownPayday of [anchor, '2026-01-02']) {
      expect(
        generatePayPeriodsForMonth('2026-05', 'biweekly', knownPayday).map((p) => p.paydayDate),
      ).toEqual(['2026-05-08', '2026-05-22']);
    }
    expect(
      generatePayPeriodsForMonth('2026-10', 'biweekly', '2026-11-13').map((p) => [
        p.paycheckIndex,
        p.paydayDate,
      ]),
    ).toEqual([
      [1, '2026-10-02'],
      [2, '2026-10-16'],
      [3, '2026-10-30'],
    ]);
  });

  it('clamps monthly cutoffs over leap day and year boundaries', () => {
    expect(generatePayPeriodsForMonth('2024-02', 'monthly')[0]).toMatchObject({
      label: 'February',
      startDate: '2024-02-01',
      endDate: '2024-02-29',
      paydayDate: '2024-02-29',
    });
    expect(generatePayPeriodsForMonth('2027-01', 'monthly', '', 25)[0]).toMatchObject({
      startDate: '2026-12-26',
      endDate: '2027-01-25',
    });
  });

  it('overlays only saved fields and keeps the paycheck key when its payday moves', () => {
    const periods = generatePayPeriodsForMonth('2024-02', 'semimonthly', '', 31, {
      '2024-02:p2': { startDate: '2024-02-17', paydayDate: '2024-03-01' },
    });
    expect(periods.map((p) => [p.periodKey, p.startDate, p.endDate, p.paydayDate])).toEqual([
      ['2024-02:p1', '2024-02-01', '2024-02-15', '2024-02-15'],
      ['2024-02:p2', '2024-02-17', '2024-02-29', '2024-03-01'],
    ]);
    expect(() => generatePayPeriodsForMonth('2025-02', 'biweekly', '2025-02-29')).toThrow();
    expect(() => generatePayPeriodsForMonth('2025-02', 'monthly', '', 0)).toThrow();
    expect(() =>
      generatePayPeriodsForMonth('2025-02', 'monthly', '', 31, {
        '2025-02:p1': { endDate: '2025-01-31' },
      }),
    ).toThrow();
  });

  function shift(date: LocalDate, start = '07:00:00Z', grossHours = 13): ResolvedShift {
    const startsAt = Date.parse(date + 'T' + start);
    return {
      id: date,
      date,
      startsAt,
      endsAt: startsAt + grossHours * 3600000,
      breakMinutes: 60,
      templateId: null,
      name: 'Work',
      icon: 'sun',
      color: '#5B7DB1',
      isOff: false,
      origin: 'manual',
      rotationId: null,
      notes: '',
      reminderOverride: null,
    };
  }

  it('pays 40 regular hours and 8 overtime hours at $30, after breaks', () => {
    const days: LocalDate[] = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'];
    const allShifts = [
      ...days.map((d) => shift(d)),
      { ...shift('2026-11-06'), isOff: true },
      shift('2026-11-07'),
    ];
    expect(
      computePayPeriodShiftEarnings({
        period: first,
        allShifts,
        baseHourlyRate: 30,
        weekStartDay: 'monday',
      }),
    ).toEqual({
      regularHours: 40,
      overtimeHours: 8,
      totalHours: 48,
      workingShiftCount: 4,
      regularPay: 1200,
      overtimePay: 360,
      autoGrossPay: 1560,
    });
  });

  it('groups Sunday with the selected week and resets the threshold for the next week', () => {
    const days: LocalDate[] = ['2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01'];
    const options = {
      period: first,
      allShifts: days.map((d) => shift(d)),
      baseHourlyRate: 30,
      overtimeMultiplier: 2,
      weeklyOvertimeThresholdHours: 36,
    };
    expect(
      computePayPeriodShiftEarnings({ ...options, weekStartDay: 'sunday' }).overtimeHours,
    ).toBe(0);
    expect(computePayPeriodShiftEarnings({ ...options, weekStartDay: 'monday' })).toMatchObject({
      overtimeHours: 12,
      overtimePay: 720,
    });
  });

  it('includes an overnight shift by start date and prorates its break at the reference time', () => {
    const night = shift('2026-11-06', '20:00:00Z', 12);
    const opts = {
      period: first,
      allShifts: [night],
      baseHourlyRate: 30,
      weekStartDay: 'monday' as const,
    };
    expect(computePayPeriodShiftEarnings(opts).totalHours).toBe(11);
    expect(
      computePayPeriodShiftEarnings({ ...opts, referenceNow: new Date('2026-11-07T02:00:00Z') })
        .totalHours,
    ).toBe(5.5);
    expect(
      computePayPeriodShiftEarnings({ ...opts, referenceNow: new Date('2026-11-06T19:00:00Z') })
        .workingShiftCount,
    ).toBe(0);
  });

  function entry(
    name: string,
    category: MonthlyFinanceEntry['category'],
    value: number,
    slot: MonthlyFinanceEntry['paycheckSlot'],
    sortOrder: number,
  ): MonthlyFinanceEntry {
    return {
      name,
      id: name,
      category,
      value,
      paycheckSlot: slot,
      sortOrder,
      valueMode: category === 'tax' ? 'percentage' : 'fixed',
      templateId: null,
      monthKey: '2026-11',
      icon: 'home',
      color: '#5B7DB1',
      isPaid: false,
    };
  }
  const entries = [
    entry('Groceries', 'expense', 400, 2, 4),
    entry('Rent', 'expense', 1200, 2, 3),
    entry('Send Money Home', 'remittance', 1500, 1, 2),
    entry('Income Tax', 'tax', 20, 0, 5),
  ];
  function budget(
    period: PayPeriodWindow,
    gross: number,
    nextPaydayDate: string,
  ): PaycheckWaterfallOptions {
    return {
      period,
      entries,
      earnings: { autoGrossPay: gross, workingShiftCount: 5 },
      nextPaydayDate,
    };
  }
  const p1 = budget(first, 2600, second.paydayDate);
  const p2 = budget(second, 2400, '2026-12-04');

  it('taxes each gross independently and preserves each running balance and allocation tag', () => {
    const month = computeMonthAggregateWaterfall('2026-11', [p2, p1]);
    expect(month).toMatchObject({
      totalGross: 5000,
      totalTaxes: 1000,
      totalTakeHome: 4000,
      totalUnallocated: 900,
      safeDailySpend: 32.14,
    });
    const a = computePaycheckWaterfall(p1);
    const b = computePaycheckWaterfall(p2);
    expect(month.paychecks).toEqual([a, b]);
    expect(a).toMatchObject({
      effectiveGross: 2600,
      totalTaxes: 520,
      takeHomePay: 2080,
      unallocated: 580,
      safeDailySpend: 41.42,
    });
    expect(b).toMatchObject({
      effectiveGross: 2400,
      totalTaxes: 480,
      takeHomePay: 1920,
      unallocated: 320,
      safeDailySpend: 22.85,
    });
    expect(
      [a, b].map((p) =>
        p.taxItems.map((t) => [t.entry.paycheckSlot, t.balanceBefore, t.balanceAfter]),
      ),
    ).toEqual([[[0, 2600, 2080]], [[0, 2400, 1920]]]);
    expect(
      month.allocations.map((i) => [
        i.entry.name,
        i.entry.paycheckSlot,
        i.paycheckIndex,
        i.balanceBefore,
        i.balanceAfter,
        i.isOverdrawn,
      ]),
    ).toEqual([
      ['Send Money Home', 1, 1, 2080, 580, false],
      ['Rent', 2, 2, 1920, 720, false],
      ['Groceries', 2, 2, 720, 320, false],
    ]);
  });

  it('applies a recurring deduction three times in a three-paycheck month and P3 savings once', () => {
    const month = '2026-10';
    const periods = generatePayPeriodsForMonth(month, 'biweekly', '2026-11-13');
    const entries = [entry('Tax', 'tax', 20, 0, 1), entry('Savings', 'savings', 50, 3, 2)].map(
      (item) => ({ ...item, monthKey: month }),
    );
    const inputs = periods.map((period, i) => ({
      ...budget(period, 100, periods[i + 1]?.paydayDate ?? '2026-11-13'),
      entries,
    }));
    const result = computeMonthAggregateWaterfall(month, inputs);
    expect(result).toMatchObject({
      totalGross: 300,
      totalTaxes: 60,
      totalTakeHome: 240,
      totalUnallocated: 190,
    });
    expect(result.allocations).toHaveLength(1);
    expect(result.allocations[0]).toMatchObject({
      paycheckIndex: 3,
      entry: { paycheckSlot: 3 },
      balanceBefore: 80,
      balanceAfter: 30,
    });
  });

  it('honors a zero override, flags overdrafts, and reports zero spend after the next payday', () => {
    const check = computePaycheckWaterfall({ ...p1, override: { manualGrossOverride: 0 } });
    expect(check).toMatchObject({
      effectiveGross: 0,
      totalTaxes: 0,
      unallocated: -1500,
      safeDailySpend: 0,
    });
    expect(check.allocations[0]?.isOverdrawn).toBe(true);
    expect(computePaycheckWaterfall({ ...p2, asOfDate: '2026-12-04' }).safeDailySpend).toBe(0);
    expect(computeMonthAggregateWaterfall('2027-01', [p1, p2])).toMatchObject({
      paychecks: [],
      totalGross: 0,
      safeDailySpend: 0,
    });
  });
});
