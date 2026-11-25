import type { PaycheckWaterfall } from './paycheckWaterfall';
import type { FinanceValueMode, PaycheckSlot, PaycheckViewFilter } from './types';

export function previewAllocation(
  checks: readonly PaycheckWaterfall[],
  filter: PaycheckViewFilter,
  slot: PaycheckSlot,
  valueMode: FinanceValueMode,
  value: number,
  editingId?: string,
): { before: number; amount: number; after: number } {
  const targets = checks.filter(
    (c) =>
      checks.length === 1 ||
      (slot === 0
        ? filter === 'all' || c.period.paycheckIndex === filter
        : c.period.paycheckIndex === slot),
  );
  let balance = 0,
    deduction = 0;
  for (const check of targets) {
    const previous = [...check.taxItems, ...check.allocations].find(
      (item) => item.entry.id === editingId,
    );
    balance +=
      Math.round(check.unallocated * 100) + Math.round((previous?.computedAmount ?? 0) * 100);
    deduction +=
      valueMode === 'percentage'
        ? Math.round(check.effectiveGross * value)
        : Math.round(value * 100);
  }
  return { before: balance / 100, amount: deduction / 100, after: (balance - deduction) / 100 };
}
