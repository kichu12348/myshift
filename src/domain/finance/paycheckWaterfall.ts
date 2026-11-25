import { daysBetween, isLocalDate } from '../dates';
import type {
  MonthlyFinanceEntry,
  PaycheckIndex,
  PayFrequency,
  PayPeriodEarnings,
  PayPeriodOverride,
  PayPeriodWindow,
  WaterfallItem,
} from './types';
import { computeMonthlyWaterfall } from './waterfall';

export interface PaycheckWaterfallOptions {
  readonly period: PayPeriodWindow;
  readonly payFrequency?: PayFrequency;
  readonly earnings: Pick<PayPeriodEarnings, 'autoGrossPay' | 'workingShiftCount'>;
  readonly entries: readonly MonthlyFinanceEntry[];
  readonly override?: PayPeriodOverride;
  /** Effective payday of the following check, including a check in the next month. */
  readonly nextPaydayDate: string;
  readonly asOfDate?: string;
}

interface PaycheckAllocation extends WaterfallItem {
  readonly paycheckIndex: PaycheckIndex;
}

export interface PaycheckWaterfall {
  readonly period: PayPeriodWindow;
  readonly effectiveGross: number;
  readonly totalTaxes: number;
  readonly takeHomePay: number;
  readonly taxItems: readonly PaycheckAllocation[];
  readonly allocations: readonly PaycheckAllocation[];
  readonly unallocated: number;
  readonly safeDailySpend: number;
}

function dailySpend(balance: number, start: string, nextPayday: string): number {
  if (!isLocalDate(start) || !isLocalDate(nextPayday))
    throw new RangeError('Invalid spending horizon');
  const days = daysBetween(start, nextPayday);
  return days > 0 ? Math.floor(Math.round(Math.max(0, balance) * 100) / days) / 100 : 0;
}

export function computePaycheckWaterfall({
  period, payFrequency,
  earnings,
  entries,
  override,
  nextPaydayDate,
  asOfDate = period.paydayDate,
}: PaycheckWaterfallOptions): PaycheckWaterfall {
  const effectiveGross = override?.manualGrossOverride ?? earnings.autoGrossPay;
  const ledger = computeMonthlyWaterfall({
    entries: entries.filter(
      (entry) =>
        entry.monthKey === period.monthKey &&
        (payFrequency === 'monthly' || entry.paycheckSlot === 0 || entry.paycheckSlot === period.paycheckIndex),
    ),
    effectiveGrossPay: effectiveGross,
    workingShiftCount: earnings.workingShiftCount,
  });
  const tag = (item: WaterfallItem): PaycheckAllocation => ({
    ...item,
    paycheckIndex: period.paycheckIndex,
  });
  return {
    period,
    effectiveGross,
    totalTaxes: ledger.totalTaxes,
    takeHomePay: ledger.netTakeHomePay,
    taxItems: ledger.taxItems.map(tag),
    allocations: ledger.waterfallItems.map(tag),
    unallocated: ledger.finalRemainingBalance,
    safeDailySpend: dailySpend(ledger.finalRemainingBalance, asOfDate, nextPaydayDate),
  };
}

export interface MonthAggregateWaterfall {
  readonly paychecks: readonly PaycheckWaterfall[];
  readonly totalGross: number;
  readonly totalTaxes: number;
  readonly totalTakeHome: number;
  readonly allocations: readonly PaycheckAllocation[];
  readonly totalUnallocated: number;
  readonly safeDailySpend: number;
}

/** The month budget spans the first payday through the day before the following month's first check. */
export function computeMonthAggregateWaterfall(
  monthKey: string,
  inputs: readonly PaycheckWaterfallOptions[],
  asOfDate?: string,
): MonthAggregateWaterfall {
  const periods = inputs
    .filter((input) => input.period.monthKey === monthKey)
    .sort((a, b) => a.period.paycheckIndex - b.period.paycheckIndex);
  const paychecks = periods.map((input) =>
    computePaycheckWaterfall(asOfDate ? { ...input, asOfDate } : input),
  );
  const sum = (key: 'effectiveGross' | 'totalTaxes' | 'takeHomePay' | 'unallocated'): number =>
    paychecks.reduce((cents, check) => cents + Math.round(check[key] * 100), 0) / 100;
  const totalUnallocated = sum('unallocated');
  const first = periods[0];
  const last = periods[periods.length - 1];
  return {
    paychecks,
    totalGross: sum('effectiveGross'),
    totalTaxes: sum('totalTaxes'),
    totalTakeHome: sum('takeHomePay'),
    totalUnallocated,
    allocations: paychecks.flatMap((check) => check.allocations),
    safeDailySpend:
      first && last
        ? dailySpend(
            totalUnallocated,
            asOfDate ?? first.asOfDate ?? first.period.paydayDate,
            last.nextPaydayDate,
          )
        : 0,
  };
}
