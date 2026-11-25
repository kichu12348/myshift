import type { MonthlyFinanceEntry, MonthlyWaterfallResult, WaterfallItem } from './types';

export interface ComputeWaterfallOptions {
  readonly entries: ReadonlyArray<MonthlyFinanceEntry>;
  readonly effectiveGrossPay: number;
  readonly workingShiftCount?: number;
}

/**
 * Pure waterfall ledger calculation supporting fixed ($) and percentage (%) values.
 * Evaluates tax entries first, producing netTakeHomePay, then evaluates non-tax entries sequentially.
 */
export function computeMonthlyWaterfall(options: ComputeWaterfallOptions): MonthlyWaterfallResult {
  const { entries, effectiveGrossPay, workingShiftCount } = options;

  const taxEntries = entries
    .filter((e) => e.category === 'tax')
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const nonTaxEntries = entries
    .filter((e) => e.category !== 'tax')
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const avgShiftPay =
    workingShiftCount !== undefined && workingShiftCount > 0 && effectiveGrossPay > 0
      ? effectiveGrossPay / workingShiftCount
      : 0;

  let currentTaxBalance = effectiveGrossPay;
  let totalTaxes = 0;
  const taxItems: WaterfallItem[] = [];

  for (const entry of taxEntries) {
    const computedAmount =
      entry.valueMode === 'percentage'
        ? Math.round(((effectiveGrossPay * entry.value) / 100) * 100) / 100
        : Math.round(entry.value * 100) / 100;

    const effectivePercentage =
      effectiveGrossPay > 0
        ? Math.round((computedAmount / effectiveGrossPay) * 100 * 100) / 100
        : 0;

    const balanceBefore = currentTaxBalance;
    const balanceAfter = Math.round((balanceBefore - computedAmount) * 100) / 100;
    const isOverdrawn = balanceAfter < 0;
    const shiftsEquivalent =
      avgShiftPay > 0 ? Math.round((computedAmount / avgShiftPay) * 10) / 10 : 0;

    totalTaxes = Math.round((totalTaxes + computedAmount) * 100) / 100;
    currentTaxBalance = balanceAfter;

    taxItems.push({
      entry,
      computedAmount,
      effectivePercentage,
      balanceBefore,
      balanceAfter,
      isOverdrawn,
      shiftsEquivalent,
    });
  }

  const netTakeHomePay = Math.round((effectiveGrossPay - totalTaxes) * 100) / 100;

  let runningBalance = netTakeHomePay;
  let totalExpenses = 0;
  let totalRemittances = 0;
  let totalSavings = 0;
  const waterfallItems: WaterfallItem[] = [];

  for (const entry of nonTaxEntries) {
    const computedAmount =
      entry.valueMode === 'percentage'
        ? Math.round(((effectiveGrossPay * entry.value) / 100) * 100) / 100
        : Math.round(entry.value * 100) / 100;

    const effectivePercentage =
      effectiveGrossPay > 0
        ? Math.round((computedAmount / effectiveGrossPay) * 100 * 100) / 100
        : 0;

    const balanceBefore = runningBalance;
    const balanceAfter = Math.round((balanceBefore - computedAmount) * 100) / 100;
    const isOverdrawn = balanceAfter < 0;
    const shiftsEquivalent =
      avgShiftPay > 0 ? Math.round((computedAmount / avgShiftPay) * 10) / 10 : 0;

    runningBalance = balanceAfter;

    if (entry.category === 'expense') {
      totalExpenses = Math.round((totalExpenses + computedAmount) * 100) / 100;
    } else if (entry.category === 'remittance') {
      totalRemittances = Math.round((totalRemittances + computedAmount) * 100) / 100;
    } else if (entry.category === 'savings') {
      totalSavings = Math.round((totalSavings + computedAmount) * 100) / 100;
    }

    waterfallItems.push({
      entry,
      computedAmount,
      effectivePercentage,
      balanceBefore,
      balanceAfter,
      isOverdrawn,
      shiftsEquivalent,
    });
  }

  const finalRemainingBalance = runningBalance;
  const isOverdrawn = finalRemainingBalance < 0;

  return {
    effectiveGrossPay,
    totalTaxes,
    netTakeHomePay,
    totalExpenses,
    totalRemittances,
    totalSavings,
    finalRemainingBalance,
    isOverdrawn,
    taxItems,
    waterfallItems,
    allItems: [...taxItems, ...waterfallItems],
  };
}
