import type { CheckSummary } from './types';

export type CheckChartEntryKind = 'bill' | 'remaining';

export interface CheckChartEntry {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly amount: number;
  readonly pctOfIncome: number | null;
  readonly sharePct: number;
  readonly colorKey: string;
  readonly icon: string;
  readonly isPaid: boolean;
  readonly kind: CheckChartEntryKind;
}

export interface CheckChartDataset {
  readonly entries: readonly CheckChartEntry[];
  readonly totalIncome: number;
  readonly totalAllocated: number;
  readonly totalPaid: number;
  readonly totalUnpaid: number;
  readonly remainingBalance: number;
  readonly isOverdrawn: boolean;
  readonly maxBarValue: number;
}

const MAX_SHORT_LABEL_LENGTH = 8;

function formatShortChartLabel(label: string): string {
  const trimmed = label.trim();
  if (trimmed.length <= MAX_SHORT_LABEL_LENGTH) {
    return trimmed;
  }
  return `${trimmed.slice(0, MAX_SHORT_LABEL_LENGTH - 1)}\u2026`;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Builds an immutable chart dataset for a single paycheck from its CheckSummary:
 * positive bill allocations plus a "Left to spend" slice/bar when remainingBalance > 0.
 */
export function buildCheckChartDataset(summary: CheckSummary): CheckChartDataset {
  const income = summary.effectiveIncome;
  const positiveBills = summary.items.filter((item) => item.resolvedAmount > 0);
  const billSum = positiveBills.reduce((sum, item) => sum + item.resolvedAmount, 0);
  const remaining = summary.remainingBalance > 0 ? summary.remainingBalance : 0;
  const shareDenominator = Math.max(income, billSum + remaining);

  const entries: CheckChartEntry[] = positiveBills.map(({ item, resolvedAmount }) => ({
    id: item.id,
    label: item.name,
    shortLabel: formatShortChartLabel(item.name),
    amount: resolvedAmount,
    pctOfIncome: income > 0 ? roundOneDecimal((resolvedAmount * 100) / income) : null,
    sharePct: shareDenominator > 0 ? roundOneDecimal((resolvedAmount * 100) / shareDenominator) : 0,
    colorKey: item.color,
    icon: item.icon,
    isPaid: item.isPaid,
    kind: 'bill',
  }));

  if (summary.remainingBalance > 0) {
    entries.push({
      id: '__remaining__',
      label: 'Left to spend',
      shortLabel: 'Left',
      amount: summary.remainingBalance,
      pctOfIncome: income > 0 ? roundOneDecimal((summary.remainingBalance * 100) / income) : null,
      sharePct:
        shareDenominator > 0
          ? roundOneDecimal((summary.remainingBalance * 100) / shareDenominator)
          : 0,
      colorKey: 'emerald',
      icon: 'dollar-sign',
      isPaid: false,
      kind: 'remaining',
    });
  }

  const rawMax = Math.max(income, ...entries.map((entry) => entry.amount), 0);
  const maxBarValue = rawMax > 0 ? Math.ceil(rawMax * 1.1) : 100;

  return {
    entries,
    totalIncome: income,
    totalAllocated: summary.totalAllocated,
    totalPaid: summary.totalPaid,
    totalUnpaid: summary.totalUnpaid,
    remainingBalance: summary.remainingBalance,
    isOverdrawn: summary.isOverdrawn,
    maxBarValue,
  };
}

/**
 * Formats Y-axis numeric labels compactly so dollar amounts fit neatly inside the axis gutter.
 */
export function formatCompactChartAxisLabel(rawLabel: string): string {
  const numeric = Number(rawLabel);
  if (!Number.isFinite(numeric)) {
    return rawLabel;
  }
  if (numeric >= 1000) {
    const thousands = Math.round((numeric / 1000) * 10) / 10;
    return `${thousands}k`;
  }
  return String(Math.round(numeric));
}
