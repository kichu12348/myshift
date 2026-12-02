import {
  buildCheckChartDataset,
  clampEndDateToNextCheck,
  computeCheckShiftIncome,
  computeCheckSummary,
  computeMonthlyStats,
  findOverlappingCheck,
  formatCompactChartAxisLabel,
  getCalendarDayCheckMeta,
  hasDateRangeOverlap,
  isDateSelectableForCheck,
  isFinanceBackup,
  isFinanceCheck,
  previewRemainingBalance,
  suggestNextCheckRange,
  suggestRangeFromStartDate,
  type FinanceBackup,
  type FinanceCheck,
  type FinanceCheckItem,
  type FinanceCheckTemplate,
  type ResolvedShift,
  type Shift,
  type ShiftTemplate,
} from '@/domain';

describe('Finance Check-Based Domain Engine', () => {
  const dayTemplate: ShiftTemplate = {
    id: 'tpl-day',
    name: 'Day',
    icon: 'sun',
    color: '#F59E0B',
    startTime: '07:00',
    endTime: '19:00',
    breakMinutes: 60,
    hourlyRate: 40,
    isOff: false,
    reminderOverride: null,
    archivedAt: null,
  };

  const offTemplate: ShiftTemplate = {
    id: 'tpl-off',
    name: 'Off',
    icon: 'coffee',
    color: '#94A3B8',
    startTime: '00:00',
    endTime: '00:00',
    breakMinutes: 0,
    hourlyRate: null,
    isOff: true,
    reminderOverride: null,
    archivedAt: null,
  };

  const templatesById = new Map<string, ShiftTemplate>([
    [dayTemplate.id, dayTemplate],
    [offTemplate.id, offTemplate],
  ]);

  const check1: FinanceCheck = {
    id: 'check-1',
    name: 'Paycheck 1',
    startDate: '2026-11-01',
    endDate: '2026-11-14',
    color: 'purple',
    templateId: 'template-paycheck-1',
    manualAmountOverride: null,
    sortOrder: 1,
  };

  const check2: FinanceCheck = {
    id: 'check-2',
    name: 'Paycheck 2',
    startDate: '2026-11-15',
    endDate: '2026-11-28',
    color: 'blue',
    templateId: 'template-paycheck-2',
    manualAmountOverride: null,
    sortOrder: 2,
  };

  describe('non-overlap detection & auto-chaining', () => {
    it('allows adjacent touching boundaries (Nov 14 and Nov 15) and rejects overlaps', () => {
      expect(hasDateRangeOverlap('2026-11-15', '2026-11-28', [check1])).toBe(false);
      expect(hasDateRangeOverlap('2026-10-18', '2026-10-31', [check1])).toBe(false);

      // Partial overlap
      expect(findOverlappingCheck('2026-11-10', '2026-11-20', [check1])?.id).toBe('check-1');
      // Full containment
      expect(findOverlappingCheck('2026-10-25', '2026-11-20', [check1])?.id).toBe('check-1');
      // Single boundary day overlap
      expect(findOverlappingCheck('2026-11-14', '2026-11-20', [check1])?.id).toBe('check-1');
      // Excluding itself succeeds when editing same range
      expect(hasDateRangeOverlap('2026-11-01', '2026-11-14', [check1], 'check-1')).toBe(false);
      // Reversed dates invalid
      expect(hasDateRangeOverlap('2026-11-20', '2026-11-15', [])).toBe(true);
    });

    it('enforces forward lock in create mode and per-other-check locking in edit mode', () => {
      // Empty list allows any valid date in create mode
      expect(isDateSelectableForCheck('2026-11-01', [], 'create')).toBe(true);

      // When check2 (Nov 15..28) exists, create mode locks everything <= Nov 28
      expect(isDateSelectableForCheck('2026-11-01', [check2], 'create')).toBe(false);
      expect(isDateSelectableForCheck('2026-11-14', [check2], 'create')).toBe(false);
      expect(isDateSelectableForCheck('2026-11-28', [check2], 'create')).toBe(false);
      expect(isDateSelectableForCheck('2026-11-29', [check2], 'create')).toBe(true);

      // Edit mode excluding check1 locks check2 dates while allowing check1 and open gap dates
      expect(isDateSelectableForCheck('2026-11-01', [check1, check2], 'edit', check1.id)).toBe(
        true,
      );
      expect(isDateSelectableForCheck('2026-11-15', [check1, check2], 'edit', check1.id)).toBe(
        false,
      );
      expect(isDateSelectableForCheck('2026-11-28', [check1, check2], 'edit', check1.id)).toBe(
        false,
      );
      expect(isDateSelectableForCheck('2026-11-29', [check1, check2], 'edit', check1.id)).toBe(
        true,
      );
    });

    it('chains new checks directly after latest endDate + 1 and respects empty/fixed template defaults', () => {
      const customTpl: FinanceCheckTemplate = {
        id: 'tpl-semi',
        name: '1st Half',
        color: 'emerald',
        defaultDurationDays: 15,
        defaultStartDay: 1,
        defaultEndDay: 15,
        sortOrder: 1,
      };

      expect(suggestNextCheckRange([], '2026-11-10')).toEqual({
        startDate: '2026-11-01',
        endDate: '2026-11-14',
      });

      expect(suggestNextCheckRange([], '2026-11-10', customTpl)).toEqual({
        startDate: '2026-11-01',
        endDate: '2026-11-15',
      });

      // Chaining from Check 1 ends Nov 14 -> Nov 15..Nov 28
      expect(suggestNextCheckRange([check1], '2026-11-10')).toEqual({
        startDate: '2026-11-15',
        endDate: '2026-11-28',
      });

      // Clamping when tapping a date before a future check
      const clamped = clampEndDateToNextCheck('2026-11-01', '2026-11-20', [check2]);
      expect(clamped.endDate).toBe('2026-11-14');
      expect(clamped.clampedBy?.id).toBe('check-2');

      expect(suggestRangeFromStartDate('2026-11-05', [check2], 14)).toEqual({
        startDate: '2026-11-05',
        endDate: '2026-11-14',
      });
    });
  });

  describe('calendar snake-bar segment classification', () => {
    it('classifies single, start, middle, end, and week row boundary flags accurately', () => {
      const singleCheck: FinanceCheck = {
        ...check1,
        id: 'single',
        startDate: '2026-11-03',
        endDate: '2026-11-03',
      };
      // November 2026 starts on Sunday (col 0 on Sunday week start)
      expect(
        getCalendarDayCheckMeta('2026-11-03', [singleCheck], { weekStart: 0 }),
      ).toMatchObject({ position: 'single', isRowStart: false, isRowEnd: false });

      // Multi-week range: Sun Nov 1 to Sat Nov 14
      expect(getCalendarDayCheckMeta('2026-11-01', [check1], { weekStart: 0 })).toMatchObject({
        position: 'start',
        isRowStart: true,
        isRowEnd: false,
      });
      expect(getCalendarDayCheckMeta('2026-11-07', [check1], { weekStart: 0 })).toMatchObject({
        position: 'middle',
        isRowStart: false,
        isRowEnd: true,
      });
      expect(getCalendarDayCheckMeta('2026-11-08', [check1], { weekStart: 0 })).toMatchObject({
        position: 'middle',
        isRowStart: true,
        isRowEnd: false,
      });
      expect(getCalendarDayCheckMeta('2026-11-14', [check1], { weekStart: 0 })).toMatchObject({
        position: 'end',
        isRowStart: false,
        isRowEnd: true,
      });
      expect(getCalendarDayCheckMeta('2026-11-15', [check1], { weekStart: 0 })).toBeNull();
    });
  });

  describe('live shift earnings query matching Stats calculation', () => {
    const makeDayShift = (id: string, date: ResolvedShift['date']): ResolvedShift => ({
      id,
      date,
      templateId: dayTemplate.id,
      name: 'Day',
      icon: 'sun',
      color: '#F59E0B',
      isOff: false,
      startsAt: new Date(`${date}T07:00:00`).getTime(),
      endsAt: new Date(`${date}T19:00:00`).getTime(),
      breakMinutes: 60, // 11h net * $40/hr = $440.00 per shift
      notes: '',
      origin: 'manual',
      rotationId: null,
      reminderOverride: null,
    });

    it('matches Stats computeMonthlyStats to the penny for [startDate, endDate] and respects overrides', () => {
      const shifts: ResolvedShift[] = [
        makeDayShift('s-before', '2026-10-31'),
        makeDayShift('s-1', '2026-11-01'),
        makeDayShift('s-2', '2026-11-05'),
        makeDayShift('s-3', '2026-11-14'),
        {
          ...makeDayShift('s-off', '2026-11-06'),
          templateId: offTemplate.id,
          name: 'Off',
          isOff: true,
        },
        makeDayShift('s-after', '2026-11-15'),
      ];

      const inRange = shifts.filter((s) => s.date >= '2026-11-01' && s.date <= '2026-11-14');
      const statsExpected = computeMonthlyStats(inRange, templatesById, { scope: 'full-month' });
      const checkIncome = computeCheckShiftIncome(check1, shifts, templatesById);

      expect(checkIncome.shiftCount).toBe(3);
      expect(checkIncome.totalHours).toBe(33);
      expect(checkIncome.autoShiftIncome).toBe(statsExpected.totalEstimatedEarnings);
      expect(checkIncome.autoShiftIncome).toBe(1320);
      expect(checkIncome.effectiveIncome).toBe(1320);
      expect(checkIncome.isManualOverride).toBe(false);

      // Manual override leaves queried stats visible while replacing effectiveIncome
      const manualIncome = computeCheckShiftIncome(
        { ...check1, manualAmountOverride: 1840 },
        shifts,
        templatesById,
      );
      expect(manualIncome.isManualOverride).toBe(true);
      expect(manualIncome.autoShiftIncome).toBe(1320);
      expect(manualIncome.effectiveIncome).toBe(1840);
    });

    it('accepts raw persisted Shift[] rows directly', () => {
      const rawShift: Shift = {
        id: 'raw-1',
        date: '2026-11-02',
        templateId: dayTemplate.id,
        name: 'Day',
        icon: 'sun',
        color: '#F59E0B',
        isOff: false,
        startsAt: new Date('2026-11-02T07:00:00').getTime(),
        endsAt: new Date('2026-11-02T19:00:00').getTime(),
        breakMinutes: 60,
        notes: '',
        source: 'manual',
        rotationId: null,
        reminderOverride: null,
        createdAt: 1,
        updatedAt: 1,
      };
      const result = computeCheckShiftIncome(check1, [rawShift], templatesById);
      expect(result.shiftCount).toBe(1);
      expect(result.effectiveIncome).toBe(440);
    });
  });

  describe('check waterfall summary and validation', () => {
    it('computes waterfall running balance, daily allowance, percentages, and previews cleanly', () => {
      const items: FinanceCheckItem[] = [
        {
          id: 'b1',
          checkId: 'check-1',
          templateItemId: null,
          name: 'Send Money Home',
          category: 'remittance',
          valueMode: 'fixed',
          value: 1500,
          icon: 'send',
          color: 'purple',
          isPaid: true,
          sortOrder: 1,
        },
        {
          id: 'b2',
          checkId: 'check-1',
          templateItemId: null,
          name: 'Savings',
          category: 'savings',
          valueMode: 'percentage',
          value: 14, // 14% of 2500 = 350
          icon: 'shield',
          color: 'emerald',
          isPaid: false,
          sortOrder: 2,
        },
      ];

      const summary = computeCheckSummary(2500, items, check1);
      expect(summary.dayCount).toBe(14);
      expect(summary.totalPaid).toBe(1500);
      expect(summary.totalUnpaid).toBe(350);
      expect(summary.totalAllocated).toBe(1850);
      expect(summary.remainingBalance).toBe(650);
      expect(summary.dailyAllowance).toBe(46.42);
      expect(summary.paidPct).toBe(60);
      expect(summary.unpaidPct).toBe(14);
      expect(summary.leftPct).toBe(26);

      expect(summary.items[0]?.balanceAfter).toBe(1000);
      expect(summary.items[1]?.resolvedAmount).toBe(350);
      expect(summary.items[1]?.balanceAfter).toBe(650);

      const preview = previewRemainingBalance(
        2500,
        items,
        {
          name: 'Phone',
          category: 'bill',
          valueMode: 'fixed',
          value: 90,
          icon: 'wifi',
          color: 'blue',
        },
      );
      expect(preview).toBe(560);
    });

    it('rejects overlapping checks in backup validation and invalid ranges in isFinanceCheck', () => {
      expect(isFinanceCheck({ ...check1, startDate: '2026-11-20', endDate: '2026-11-10' })).toBe(false);

      const overlappingBackup: FinanceBackup = {
        checkTemplates: [],
        templateItems: [],
        checks: [
          check1,
          {
            ...check2,
            startDate: '2026-11-14', // overlaps Nov 14 boundary
          },
        ],
        checkItems: [],
      };
      expect(isFinanceBackup(overlappingBackup)).toBe(false);
    });
  });

  describe('check chart dataset builder', () => {
    it('builds bill and remaining entries with percentages and omits remaining when overdrawn', () => {
      const items: FinanceCheckItem[] = [
        {
          id: 'b1',
          checkId: 'check-1',
          templateItemId: null,
          name: 'Send Money Home',
          category: 'remittance',
          valueMode: 'fixed',
          value: 1500,
          icon: 'send',
          color: 'purple',
          isPaid: true,
          sortOrder: 1,
        },
        {
          id: 'b2',
          checkId: 'check-1',
          templateItemId: null,
          name: 'Phone',
          category: 'bill',
          valueMode: 'fixed',
          value: 100,
          icon: 'wifi',
          color: 'blue',
          isPaid: false,
          sortOrder: 2,
        },
      ];

      const summary = computeCheckSummary(2000, items, check1);
      const dataset = buildCheckChartDataset(summary);
      expect(dataset.entries).toHaveLength(3);
      expect(dataset.entries[0]).toMatchObject({
        id: 'b1',
        label: 'Send Money Home',
        shortLabel: 'Send Mo…',
        amount: 1500,
        pctOfIncome: 75,
        kind: 'bill',
      });
      expect(dataset.entries[2]).toMatchObject({
        id: '__remaining__',
        label: 'Left to spend',
        amount: 400,
        pctOfIncome: 20,
        kind: 'remaining',
      });
      expect(dataset.maxBarValue).toBe(2200);

      const overdrawn = buildCheckChartDataset(computeCheckSummary(1000, items, check1));
      expect(overdrawn.isOverdrawn).toBe(true);
      expect(overdrawn.entries).toHaveLength(2);

      expect(formatCompactChartAxisLabel('1500')).toBe('1.5k');
      expect(formatCompactChartAxisLabel('450')).toBe('450');
    });
  });
});
