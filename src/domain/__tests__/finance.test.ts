import {
  computePaycheckSummary,
  defaultFinanceSettings,
  getMostRecentFriday,
  getNearestPayday,
  getPaycheckSlotForDate,
  isFinanceBackup,
  parseAmount,
  previewRemainingBalance,
  roundCents,
  stepPayday,
  type FinanceBackup,
  type PaycheckItem,
} from '@/domain';

function makeItem(overrides: Partial<PaycheckItem> = {}): PaycheckItem {
  return {
    id: 'item-1',
    paycheckKey: '2026-11-06',
    presetId: null,
    name: 'Rent',
    category: 'bill',
    valueMode: 'fixed',
    value: 1200,
    icon: 'home',
    color: 'Sky',
    isPaid: false,
    sortOrder: 1,
    ...overrides,
  };
}

describe('domain/finance biweekly engine', () => {
  describe('stepPayday', () => {
    it('steps forward and backward by exact 14-day intervals across months, leap day, and year end', () => {
      expect(stepPayday('2026-11-06', 0)).toBe('2026-11-06');
      expect(stepPayday('2026-11-06', 1)).toBe('2026-11-20');
      expect(stepPayday('2026-11-20', 1)).toBe('2026-12-04');
      expect(stepPayday('2026-12-18', 1)).toBe('2027-01-01');
      expect(stepPayday('2027-01-01', -1)).toBe('2026-12-18');
      expect(stepPayday('2024-02-16', 1)).toBe('2024-03-01');
      expect(stepPayday('2024-02-15', 1)).toBe('2024-02-29');
    });

    it('rejects invalid dates and non-integer steps', () => {
      expect(() => stepPayday('2026-02-30', 1)).toThrow(RangeError);
      expect(() => stepPayday('2026-11-06', 1.5)).toThrow(RangeError);
    });
  });

  describe('getPaycheckSlotForDate', () => {
    it('classifies 1st as A, 2nd as B, and 3rd in a 3-paycheck month as C', () => {
      const anchor = '2026-11-06';
      expect(getPaycheckSlotForDate(anchor, '2026-11-06')).toBe('A');
      expect(getPaycheckSlotForDate(anchor, '2026-11-20')).toBe('B');
      expect(getPaycheckSlotForDate(anchor, '2026-12-04')).toBe('A');
      expect(getPaycheckSlotForDate(anchor, '2026-12-18')).toBe('B');

      // January 2027 has 3 biweekly paydays: Jan 1, Jan 15, Jan 29
      expect(getPaycheckSlotForDate(anchor, '2027-01-01')).toBe('A');
      expect(getPaycheckSlotForDate(anchor, '2027-01-15')).toBe('B');
      expect(getPaycheckSlotForDate(anchor, '2027-01-29')).toBe('C');
    });

    it('handles dates prior to anchorPaydayDate accurately (negative modulo)', () => {
      const anchor = '2026-11-06';
      expect(getPaycheckSlotForDate(anchor, '2026-10-09')).toBe('A');
      expect(getPaycheckSlotForDate(anchor, '2026-10-23')).toBe('B');

      // July 2026 has 3 paydays on this cadence: Jul 3, Jul 17, Jul 31
      expect(getPaycheckSlotForDate(anchor, '2026-07-03')).toBe('A');
      expect(getPaycheckSlotForDate(anchor, '2026-07-17')).toBe('B');
      expect(getPaycheckSlotForDate(anchor, '2026-07-31')).toBe('C');
    });
  });

  describe('getNearestPayday & getMostRecentFriday', () => {
    it('returns the most recent or current payday on or before referenceDate', () => {
      const anchor = '2026-11-06';
      expect(getNearestPayday(anchor, '2026-11-06')).toBe('2026-11-06');
      expect(getNearestPayday(anchor, '2026-11-19')).toBe('2026-11-06');
      expect(getNearestPayday(anchor, '2026-11-20')).toBe('2026-11-20');
      expect(getNearestPayday(anchor, '2026-11-05')).toBe('2026-10-23');
      expect(getNearestPayday(anchor, '2026-10-23')).toBe('2026-10-23');
      expect(getNearestPayday(anchor, '2026-10-22')).toBe('2026-10-09');
    });

    it('computes default finance settings anchored to most recent Friday', () => {
      expect(getMostRecentFriday('2026-11-06')).toBe('2026-11-06');
      expect(getMostRecentFriday('2026-12-02')).toBe('2026-11-27');
      expect(defaultFinanceSettings('2026-12-02')).toEqual({
        id: 'default',
        anchorPaydayDate: '2026-11-27',
        defaultPaycheckAmount: 2500,
      });
    });
  });

  describe('computePaycheckSummary & money helpers', () => {
    it('computes fixed and percentage items, running balances, daily allowance, and percentages', () => {
      const items: readonly PaycheckItem[] = [
        makeItem({ id: 'b2', name: 'Groceries', value: 350, isPaid: false, sortOrder: 2 }),
        makeItem({ id: 'b1', name: 'Send Home', value: 1500, isPaid: true, sortOrder: 1 }),
      ];

      const summary = computePaycheckSummary(2500, items);
      expect(summary.items.map((r) => [r.item.id, r.resolvedAmount, r.balanceAfter])).toEqual([
        ['b1', 1500, 1000],
        ['b2', 350, 650],
      ]);
      expect(summary).toMatchObject({
        amount: 2500,
        totalAllocated: 1850,
        totalPaid: 1500,
        totalUnpaid: 350,
        remainingBalance: 650,
        isOverdrawn: false,
        dailyAllowance: 46.42,
        paidPct: 60,
        unpaidPct: 14,
        leftPct: 26,
      });
    });

    it('resolves percentage items with roundCents and handles overdrawn & zero paychecks', () => {
      expect(roundCents(1.005)).toBe(1.01);
      const pctItem = makeItem({
        id: 'pct',
        name: 'Savings',
        valueMode: 'percentage',
        value: 10,
        isPaid: false,
        sortOrder: 1,
      });
      const fixedItem = makeItem({
        id: 'rent',
        name: 'Rent',
        valueMode: 'fixed',
        value: 2600,
        isPaid: true,
        sortOrder: 2,
      });

      const overdrawn = computePaycheckSummary(2500, [pctItem, fixedItem]);
      expect(overdrawn.items[0]?.resolvedAmount).toBe(250);
      expect(overdrawn.items[0]?.balanceAfter).toBe(2250);
      expect(overdrawn.items[1]?.balanceAfter).toBe(-350);
      expect(overdrawn).toMatchObject({
        totalAllocated: 2850,
        totalPaid: 2600,
        totalUnpaid: 250,
        remainingBalance: -350,
        isOverdrawn: true,
        dailyAllowance: 0,
        paidPct: 100,
        unpaidPct: 0,
        leftPct: 0,
      });

      const zeroCheck = computePaycheckSummary(0, [makeItem({ value: 100 })]);
      expect(zeroCheck).toMatchObject({
        remainingBalance: -100,
        isOverdrawn: true,
        dailyAllowance: 0,
        paidPct: 0,
        unpaidPct: 0,
        leftPct: 0,
      });
    });

    it('previews live remaining balance when adding or editing an item', () => {
      const existing = [makeItem({ id: 'b1', value: 1000 })];
      const draft = {
        name: 'Phone',
        category: 'bill' as const,
        valueMode: 'percentage' as const,
        value: 10,
        icon: 'wifi',
        color: 'Sky',
      };
      expect(previewRemainingBalance(2500, existing, draft)).toBe(1250);
      expect(previewRemainingBalance(2500, existing, draft, 'b1')).toBe(2250);
    });

    it('parses valid currency amounts and validates backups', () => {
      expect(parseAmount('0')).toBe(0);
      expect(parseAmount(' .25 ')).toBe(0.25);
      for (const bad of ['', '-5', '12.345', '1e4', '999999999999999999']) {
        expect(parseAmount(bad)).toBeNull();
      }

      const validBackup: FinanceBackup = {
        settings: { id: 'default', anchorPaydayDate: '2026-11-06', defaultPaycheckAmount: 2500 },
        presets: [
          {
            id: 'p1',
            slot: 'A',
            name: 'Phone',
            category: 'bill',
            valueMode: 'fixed',
            value: 90,
            icon: 'wifi',
            color: 'Sky',
            sortOrder: 1,
            isActive: true,
          },
        ],
        paychecks: [
          {
            paycheckKey: '2026-11-06',
            slot: 'A',
            amount: 2500,
            isCustomAmount: false,
            isInitialized: true,
          },
        ],
        items: [makeItem({ paycheckKey: '2026-11-06' })],
      };
      expect(isFinanceBackup(validBackup)).toBe(true);
      expect(
        isFinanceBackup({
          ...validBackup,
          items: [makeItem({ paycheckKey: '2026-11-20' })],
        }),
      ).toBe(false);
    });
  });
});
