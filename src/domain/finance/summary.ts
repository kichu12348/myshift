import { daysBetween } from '../dates';
import { roundCents, toCents } from './money';
import type {
  CheckSummary,
  CheckSummaryItem,
  FinanceAllocationFields,
  FinanceCheck,
  FinanceCheckItem,
} from './types';

export function resolveAllocationCents(
  incomeAmount: number,
  item: FinanceAllocationFields,
): number {
  if (item.valueMode === 'fixed') {
    return toCents(item.value);
  }
  return toCents(roundCents(incomeAmount * (item.value / 100)));
}

/**
 * Computes resolved dollar amounts, running balanceAfter per item in sortOrder,
 * paid/unpaid/remaining totals, dynamic date-range daily allowance, and bar percentages.
 */
export function computeCheckSummary(
  effectiveIncome: number,
  items: readonly FinanceCheckItem[],
  range: Pick<FinanceCheck, 'startDate' | 'endDate'>,
): CheckSummary {
  const incomeCents = toCents(effectiveIncome);
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  const dayCount = Math.max(1, daysBetween(range.startDate, range.endDate) + 1);

  let runningCents = incomeCents;
  let paidCents = 0;
  let unpaidCents = 0;

  const summaryItems: CheckSummaryItem[] = sorted.map((item) => {
    const itemCents = resolveAllocationCents(effectiveIncome, item);
    runningCents -= itemCents;
    if (item.isPaid) {
      paidCents += itemCents;
    } else {
      unpaidCents += itemCents;
    }
    return {
      item,
      resolvedAmount: itemCents / 100,
      balanceAfter: runningCents / 100,
    };
  });

  const totalAllocatedCents = paidCents + unpaidCents;
  const remainingCents = incomeCents - totalAllocatedCents;
  const dailyCents = remainingCents > 0 ? Math.floor(remainingCents / dayCount) : 0;

  let paidPct = 0;
  let unpaidPct = 0;
  let leftPct = 0;

  if (incomeCents > 0) {
    const fundedPaidCents = Math.min(paidCents, incomeCents);
    const fundedUnpaidCents = Math.min(unpaidCents, Math.max(0, incomeCents - fundedPaidCents));
    const fundedLeftCents = Math.max(0, remainingCents);

    paidPct = (fundedPaidCents * 100) / incomeCents;
    unpaidPct = (fundedUnpaidCents * 100) / incomeCents;
    leftPct = (fundedLeftCents * 100) / incomeCents;
  }

  return {
    effectiveIncome: incomeCents / 100,
    items: summaryItems,
    totalAllocated: totalAllocatedCents / 100,
    totalPaid: paidCents / 100,
    totalUnpaid: unpaidCents / 100,
    remainingBalance: remainingCents / 100,
    isOverdrawn: remainingCents < 0,
    dayCount,
    dailyAllowance: dailyCents / 100,
    paidPct,
    unpaidPct,
    leftPct,
  };
}

/**
 * Computes the live remaining balance when adding or editing a bill in BillEditorModal.
 */
export function previewRemainingBalance(
  effectiveIncome: number,
  items: readonly FinanceCheckItem[],
  draft: FinanceAllocationFields,
  editingItemId?: string,
): number {
  const incomeCents = toCents(effectiveIncome);
  const otherAllocatedCents = items
    .filter((item) => item.id !== editingItemId)
    .reduce((sum, item) => sum + resolveAllocationCents(effectiveIncome, item), 0);
  const draftCents = resolveAllocationCents(effectiveIncome, draft);
  return (incomeCents - otherAllocatedCents - draftCents) / 100;
}
