import type { LocalDate } from '../types/dates';

export type PaycheckSlot = 'A' | 'B' | 'C';
export type PresetSlot = PaycheckSlot | 'ALL';
export type FinanceCategory = 'bill' | 'remittance' | 'savings' | 'deduction' | 'other';
export type FinanceValueMode = 'fixed' | 'percentage';

export interface FinanceSettings {
  readonly id: 'default';
  readonly anchorPaydayDate: LocalDate;
  readonly defaultPaycheckAmount: number;
}

export interface FinanceAllocationFields {
  readonly name: string;
  readonly category: FinanceCategory;
  readonly valueMode: FinanceValueMode;
  readonly value: number;
  readonly icon: string;
  readonly color: string;
}

export interface FinancePreset extends FinanceAllocationFields {
  readonly id: string;
  readonly slot: PresetSlot;
  readonly sortOrder: number;
  readonly isActive: boolean;
}

export interface Paycheck {
  readonly paycheckKey: LocalDate;
  readonly slot: PaycheckSlot;
  readonly amount: number;
  readonly isCustomAmount: boolean;
  readonly isInitialized: boolean;
}

export interface PaycheckItem extends FinanceAllocationFields {
  readonly id: string;
  readonly paycheckKey: LocalDate;
  readonly presetId: string | null;
  readonly isPaid: boolean;
  readonly sortOrder: number;
}

export interface PaycheckSummaryItem {
  readonly item: PaycheckItem;
  readonly resolvedAmount: number;
  readonly balanceAfter: number;
}

export interface PaycheckSummary {
  readonly amount: number;
  readonly items: readonly PaycheckSummaryItem[];
  readonly totalAllocated: number;
  readonly totalPaid: number;
  readonly totalUnpaid: number;
  readonly remainingBalance: number;
  readonly isOverdrawn: boolean;
  readonly dailyAllowance: number;
  readonly paidPct: number;
  readonly unpaidPct: number;
  readonly leftPct: number;
}

export interface LoadedPaycheck {
  readonly paycheck: Paycheck;
  readonly items: readonly PaycheckItem[];
}

export interface FinanceBackup {
  readonly settings: FinanceSettings | null;
  readonly presets: readonly FinancePreset[];
  readonly paychecks: readonly Paycheck[];
  readonly items: readonly PaycheckItem[];
}
