import type { LocalDate } from '../types/dates';

export type FinanceCategory = 'bill' | 'remittance' | 'savings' | 'deduction' | 'other';
export type FinanceValueMode = 'fixed' | 'percentage';

export interface FinanceAllocationFields {
  readonly name: string;
  readonly category: FinanceCategory;
  readonly valueMode: FinanceValueMode;
  readonly value: number;
  readonly icon: string;
  readonly color: string;
}

export interface FinanceCheckTemplate {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly defaultDurationDays: number | null;
  readonly defaultStartDay: number | null;
  readonly defaultEndDay: number | null;
  readonly sortOrder: number;
}

export interface FinanceTemplateItem extends FinanceAllocationFields {
  readonly id: string;
  readonly templateId: string;
  readonly sortOrder: number;
}

export interface FinanceCheck {
  readonly id: string;
  readonly name: string;
  readonly startDate: LocalDate;
  readonly endDate: LocalDate;
  readonly color: string;
  readonly templateId: string | null;
  readonly manualAmountOverride: number | null;
  readonly sortOrder: number;
}

export interface FinanceCheckItem extends FinanceAllocationFields {
  readonly id: string;
  readonly checkId: string;
  readonly templateItemId: string | null;
  readonly isPaid: boolean;
  readonly sortOrder: number;
}

export type CalendarDayCheckPosition = 'single' | 'start' | 'middle' | 'end';

export interface CalendarDayCheckMeta {
  readonly check: FinanceCheck;
  readonly position: CalendarDayCheckPosition;
  readonly isRowStart: boolean;
  readonly isRowEnd: boolean;
}

export interface CheckShiftIncome {
  readonly shiftCount: number;
  readonly totalHours: number;
  readonly autoShiftIncome: number;
  readonly effectiveIncome: number;
  readonly isManualOverride: boolean;
}

export interface CheckSummaryItem {
  readonly item: FinanceCheckItem;
  readonly resolvedAmount: number;
  readonly balanceAfter: number;
}

export interface CheckSummary {
  readonly effectiveIncome: number;
  readonly items: readonly CheckSummaryItem[];
  readonly totalAllocated: number;
  readonly totalPaid: number;
  readonly totalUnpaid: number;
  readonly remainingBalance: number;
  readonly isOverdrawn: boolean;
  readonly dayCount: number;
  readonly dailyAllowance: number;
  readonly paidPct: number;
  readonly unpaidPct: number;
  readonly leftPct: number;
}

export interface SuggestedCheckRange {
  readonly startDate: LocalDate;
  readonly endDate: LocalDate;
}

export interface FinanceBackup {
  readonly checkTemplates: readonly FinanceCheckTemplate[];
  readonly templateItems: readonly FinanceTemplateItem[];
  readonly checks: readonly FinanceCheck[];
  readonly checkItems: readonly FinanceCheckItem[];
}
