import { BIWEEKLY_DAYS, roundCents, toCents } from './money';
import type {
  FinanceAllocationFields,
  PaycheckItem,
  PaycheckSummary,
  PaycheckSummaryItem,
} from './types';

function resolveItemCents(amount: number, item: FinanceAllocationFields): number {
  if (item.valueMode === 'fixed') {
    return toCents(item.value);
  }
  return toCents(roundCents(amount * (item.value / 100)));
}

/**
 * Computes resolved dollar amounts, running balanceAfter per item in sortOrder,
 * paid/unpaid/remaining totals, daily 14-day allowance, and progress bar percentages.
 */
export function computePaycheckSummary(
  amount: number,
  items: readonly PaycheckItem[],
): PaycheckSummary {
  const amountCents = toCents(amount);
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  let runningCents = amountCents;
  let paidCents = 0;
  let unpaidCents = 0;

  const summaryItems: PaycheckSummaryItem[] = sorted.map((item) => {
    const itemCents = resolveItemCents(amount, item);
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
  const remainingCents = amountCents - totalAllocatedCents;
  const dailyCents = remainingCents > 0 ? Math.floor(remainingCents / BIWEEKLY_DAYS) : 0;

  let paidPct = 0;
  let unpaidPct = 0;
  let leftPct = 0;

  if (amountCents > 0) {
    const fundedPaidCents = Math.min(paidCents, amountCents);
    const fundedUnpaidCents = Math.min(unpaidCents, Math.max(0, amountCents - fundedPaidCents));
    const fundedLeftCents = Math.max(0, remainingCents);

    paidPct = (fundedPaidCents * 100) / amountCents;
    unpaidPct = (fundedUnpaidCents * 100) / amountCents;
    leftPct = (fundedLeftCents * 100) / amountCents;
  }

  return {
    amount: amountCents / 100,
    items: summaryItems,
    totalAllocated: totalAllocatedCents / 100,
    totalPaid: paidCents / 100,
    totalUnpaid: unpaidCents / 100,
    remainingBalance: remainingCents / 100,
    isOverdrawn: remainingCents < 0,
    dailyAllowance: dailyCents / 100,
    paidPct,
    unpaidPct,
    leftPct,
  };
}

/**
 * Computes the live remaining balance when adding or editing a bill in BillEditorSheet.
 */
export function previewRemainingBalance(
  amount: number,
  items: readonly PaycheckItem[],
  draft: FinanceAllocationFields,
  editingItemId?: string,
): number {
  const amountCents = toCents(amount);
  const otherAllocatedCents = items
    .filter((item) => item.id !== editingItemId)
    .reduce((sum, item) => sum + resolveItemCents(amount, item), 0);
  const draftCents = resolveItemCents(amount, draft);
  return (amountCents - otherAllocatedCents - draftCents) / 100;
}
