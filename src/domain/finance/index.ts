import { addMonths, getMonthEndDate, getMonthStartDate } from '../calendar';
import { addDays, daysBetween, isLocalDate } from '../dates';
import type { LocalDate } from '../types/dates';
import { computeShiftDurationMinutes } from '../stats';
import type { ResolvedShift } from '../types/resolvedShift';
import type { ShiftTemplate } from '../types/template';
import type { PayRule } from '../types/stats';
import type {
  FinanceRuleType,
  FinanceTemplate,
  FinanceValueMode,
  MonthlyFinanceConfig,
  MonthlyFinanceEntry,
  PayCycleLengthUnit,
  PayCycleProfile,
  PayCycleSettings,
  PayPeriodShiftEarnings,
  PayPeriodWindowResult,
} from './types';

import { DEFAULT_PAY_CYCLE_SETTINGS, monthlyCutoff } from './payPeriods';
import { computeWeeklyEarnings, type WeeklyEarningsOptions } from './weeklyEarnings';
import type { PayPeriodEarnings } from './types';

export * from './types';
export * from './waterfall';
export {
  computePaycheckWaterfall,
  computeMonthAggregateWaterfall,
  type PaycheckWaterfallOptions,
  type PaycheckWaterfall,
  type MonthAggregateWaterfall,
} from './paycheckWaterfall';
export {
  generatePayPeriodsForMonth,
  DEFAULT_PAY_CYCLE_SETTINGS,
  isPayFrequency,
  isPaycheckSlot,
  isPayPeriodKey,
  isValidPayCycleSettings,
  isPeriodOverrideMap,
} from './payPeriods';
export type { WeeklyEarningsOptions } from './weeklyEarnings';

export const DEFAULT_PAY_CYCLE_PROFILE: PayCycleProfile = {
  isConfigured: false,
  paydayDayOfMonth: 25,
  anchorPaydayDate: '',
  cycleLengthUnit: 'financial-month',
  cycleLengthDays: 28,
};

const ALLOWED_RULE_TYPES: readonly FinanceRuleType[] = [
  'tax',
  'expense',
  'remittance',
  'savings',
] as const;

const ALLOWED_VALUE_MODES: readonly FinanceValueMode[] = ['fixed', 'percentage'] as const;

const ALLOWED_CYCLE_UNITS: readonly PayCycleLengthUnit[] = ['financial-month', 'days'] as const;

export function isFinanceRuleType(value: unknown): value is FinanceRuleType {
  return typeof value === 'string' && (ALLOWED_RULE_TYPES as readonly string[]).includes(value);
}

export function isFinanceValueMode(value: unknown): value is FinanceValueMode {
  return typeof value === 'string' && (ALLOWED_VALUE_MODES as readonly string[]).includes(value);
}

export function isPayCycleLengthUnit(value: unknown): value is PayCycleLengthUnit {
  return typeof value === 'string' && (ALLOWED_CYCLE_UNITS as readonly string[]).includes(value);
}

function parseMonthKey(monthKey: string): { year: number; month: number } {
  const parts = monthKey.split('-');
  const year = parts[0] !== undefined ? Number(parts[0]) : 0;
  const month = parts[1] !== undefined ? Number(parts[1]) : 0;

  if (year < 1900 || year > 2100 || month < 1 || month > 12) {
    throw new Error(`Invalid monthKey: ${monthKey}. Must be YYYY-MM format`);
  }

  return { year, month };
}

/**
 * Resolves the explicit start and end date for a month's pay period.
 * If config has periodStartDate & periodEndDate set, use them directly (startDate <= endDate).
 * Otherwise, defaults to the first day (YYYY-MM-01) and last day (YYYY-MM-28/30/31) of monthKey.
 */
export function resolvePayPeriodDates(
  monthKey: string,
  config?: MonthlyFinanceConfig | null,
): { startDate: string; endDate: string } {
  const start = config?.periodStartDate ?? config?.customStartDate;
  const end = config?.periodEndDate ?? config?.customEndDate;
  if (start && end) {
    return start <= end ? { startDate: start, endDate: end } : { startDate: end, endDate: start };
  }
  const ym = parseMonthKey(monthKey);
  return {
    startDate: getMonthStartDate(ym),
    endDate: getMonthEndDate(ym),
  };
}

/**
 * Resolves the pay-period date window for a given monthKey.
 * First calculates the automatic guess based on the PayCycleProfile,
 * then applies any manual start/end date overrides from MonthlyFinanceConfig.
 */
export function resolvePayPeriodWindow(
  monthKey: string,
  profile: PayCycleProfile,
  config?: MonthlyFinanceConfig | null,
): PayPeriodWindowResult {
  const ym = parseMonthKey(monthKey);
  let guessedStartDate: LocalDate;
  let guessedEndDate: LocalDate;

  if (profile.cycleLengthUnit === 'financial-month') {
    // End date is paydayDayOfMonth inside monthKey (clamped to the days of this month)
    const cutoff = Math.max(1, Math.min(31, profile.paydayDayOfMonth));
    guessedEndDate = monthlyCutoff(ym, cutoff);
    guessedStartDate = addDays(monthlyCutoff(addMonths(ym, -1), cutoff), 1);
  } else {
    // cycleLengthUnit === 'days'
    const cycleDays = profile.cycleLengthDays > 0 ? profile.cycleLengthDays : 28;

    if (!isLocalDate(profile.anchorPaydayDate)) {
      // If anchor is unconfigured/invalid, fallback to month boundaries
      const monthStart = getMonthStartDate(ym);
      const monthEnd = getMonthEndDate(ym);
      guessedStartDate = monthStart;
      guessedEndDate = monthEnd;
    } else {
      const monthStart = getMonthStartDate(ym);
      const monthEnd = getMonthEndDate(ym);
      const anchor: import('../types/dates').LocalDate = profile.anchorPaydayDate;

      const dStart = daysBetween(anchor, monthStart);
      const dEnd = daysBetween(anchor, monthEnd);

      const kMin = Math.ceil(dStart / cycleDays);
      const kMax = Math.floor(dEnd / cycleDays);

      let k: number;
      if (kMin <= kMax) {
        // At least one payday in month; pick the last payday in the month
        k = kMax;
      } else {
        // No payday falls strictly in this month; pick the payday closest to monthEnd
        k = Math.round(dEnd / cycleDays);
      }

      guessedEndDate = addDays(anchor, k * cycleDays);
      guessedStartDate = addDays(guessedEndDate, -(cycleDays - 1));
    }
  }

  const effectiveStartDate = config?.periodStartDate ?? config?.customStartDate ?? guessedStartDate;
  const effectiveEndDate = config?.periodEndDate ?? config?.customEndDate ?? guessedEndDate;
  const isDateRangeCustomized =
    (config?.periodStartDate !== null && config?.periodStartDate !== undefined) ||
    (config?.periodEndDate !== null && config?.periodEndDate !== undefined) ||
    (config?.customStartDate !== null && config?.customStartDate !== undefined) ||
    (config?.customEndDate !== null && config?.customEndDate !== undefined);

  return {
    guessedStartDate,
    guessedEndDate,
    effectiveStartDate,
    effectiveEndDate,
    isDateRangeCustomized,
  };
}

export interface ComputePayPeriodShiftEarningsOptions {
  readonly shifts: ReadonlyArray<ResolvedShift>;
  readonly templatesById: ReadonlyMap<string, ShiftTemplate>;
  readonly effectiveStartDate?: string | undefined;
  readonly effectiveEndDate?: string | undefined;
  readonly startDate?: string | undefined;
  readonly endDate?: string | undefined;
  readonly todayDate?: string | undefined;
  readonly config?: MonthlyFinanceConfig | null;
  readonly mode?: 'full' | 'to-date';
  readonly referenceNow?: number | Date;
  readonly payRules?: ReadonlyArray<PayRule>;
}

/**
 * Calculates earnings from shifts within the effective pay period window.
 * Filters shifts falling in [startDate..effectiveEndDate] and clamps up to todayDate / referenceNow if mode === 'to-date'.
 */
export function computePayPeriodShiftEarnings(options: WeeklyEarningsOptions): PayPeriodEarnings;
export function computePayPeriodShiftEarnings(
  options: ComputePayPeriodShiftEarningsOptions,
): PayPeriodShiftEarnings;
export function computePayPeriodShiftEarnings(
  options: ComputePayPeriodShiftEarningsOptions | WeeklyEarningsOptions,
): PayPeriodShiftEarnings | PayPeriodEarnings {
  if ('period' in options) return computeWeeklyEarnings(options);
  const { shifts, templatesById, config, mode = 'full', referenceNow, payRules } = options;

  const startDate = options.startDate ?? options.effectiveStartDate ?? '';
  const baseEndDate = options.endDate ?? options.effectiveEndDate ?? '';
  const effectiveEndDate =
    mode === 'to-date' && options.todayDate && options.todayDate < baseEndDate
      ? options.todayDate
      : baseEndDate;

  const cutoffTime =
    mode === 'to-date' && referenceNow !== undefined
      ? typeof referenceNow === 'number'
        ? referenceNow
        : referenceNow.getTime()
      : undefined;

  let workingShiftCount = 0;
  let totalNetMinutes = 0;
  let rawGrossPay = 0;

  for (const shift of shifts) {
    // Filter shifts within the date range [startDate, effectiveEndDate]
    if (shift.date < startDate || shift.date > effectiveEndDate) {
      continue;
    }

    if (cutoffTime !== undefined) {
      if (shift.isOff) {
        if (shift.startsAt > cutoffTime) {
          continue;
        }
      } else {
        if (shift.startsAt > cutoffTime) {
          continue;
        }
        const effectiveEnd = Math.min(shift.endsAt, cutoffTime);
        if (effectiveEnd <= shift.startsAt) {
          continue;
        }
      }
    }

    if (shift.isOff) {
      continue;
    }

    workingShiftCount += 1;
    const duration = computeShiftDurationMinutes(shift, cutoffTime);
    totalNetMinutes += duration.netMinutes;

    const template = shift.templateId !== null ? templatesById.get(shift.templateId) : undefined;
    const hourlyRate = template?.hourlyRate ?? null;

    if (hourlyRate !== null && hourlyRate > 0 && Number.isFinite(hourlyRate)) {
      if (payRules !== undefined && payRules.length > 0) {
        for (const rule of payRules) {
          rawGrossPay += rule({
            shift,
            netMinutes: duration.netMinutes,
            hourlyRate,
          });
        }
      } else {
        rawGrossPay += (duration.netMinutes / 60) * hourlyRate;
      }
    }
  }

  const autoGrossPay = Math.round(rawGrossPay * 100) / 100;
  const isManualGrossOverride =
    config?.manualGrossOverride !== null && config?.manualGrossOverride !== undefined;
  const effectiveGrossPay = isManualGrossOverride ? config.manualGrossOverride : autoGrossPay;

  return {
    autoGrossPay,
    effectiveGrossPay,
    totalNetMinutes,
    workingShiftCount,
    isManualGrossOverride,
  };
}

/**
 * Clones a month's finance entries into a target month.
 * Preserves each item's valueMode, value, category, name, icon, color, and sortOrder.
 * Initializes target items with isPaid = false, and fresh config with no overrides.
 */
export function cloneMonthFinanceStructure(
  sourceEntries: ReadonlyArray<MonthlyFinanceEntry>,
  targetMonthKey: string,
  idGenerator: () => string,
  settings?: Partial<PayCycleSettings>,
): {
  readonly entries: MonthlyFinanceEntry[];
  readonly config: MonthlyFinanceConfig;
} {
  const entries: MonthlyFinanceEntry[] = sourceEntries.map((entry) => ({
    id: idGenerator(),
    monthKey: targetMonthKey,
    paycheckSlot: entry.paycheckSlot,
    templateId: entry.templateId,
    name: entry.name,
    category: entry.category,
    valueMode: entry.valueMode,
    value: entry.value,
    icon: entry.icon,
    color: entry.color,
    sortOrder: entry.sortOrder,
    isPaid: false,
  }));

  const config: MonthlyFinanceConfig = {
    payFrequency: settings?.payFrequency ?? DEFAULT_PAY_CYCLE_SETTINGS.payFrequency,
    anchorPaydayDate: settings?.anchorPaydayDate ?? DEFAULT_PAY_CYCLE_SETTINGS.anchorPaydayDate,
    overtimeMultiplier:
      settings?.overtimeMultiplier ?? DEFAULT_PAY_CYCLE_SETTINGS.overtimeMultiplier,
    weeklyOvertimeThresholdHours:
      settings?.weeklyOvertimeThresholdHours ??
      DEFAULT_PAY_CYCLE_SETTINGS.weeklyOvertimeThresholdHours,
    monthKey: targetMonthKey,
    customStartDate: null,
    customEndDate: null,
    periodStartDate: null,
    periodEndDate: null,
    manualGrossOverride: null,
    notes: '',
  };

  return { entries, config };
}

/**
 * Generates initial monthly finance entries for a month from a list of finance templates.
 */
export function populateMonthFromTemplates(
  templates: ReadonlyArray<FinanceTemplate>,
  targetMonthKey: string,
  idGenerator: () => string,
): MonthlyFinanceEntry[] {
  return templates
    .filter((template) => template.isActive)
    .map((template, index) => ({
      id: idGenerator(),
      monthKey: targetMonthKey,
      paycheckSlot: template.paycheckSlot,
      templateId: template.id,
      name: template.name,
      category: template.category,
      valueMode: template.valueMode,
      value: template.value,
      icon: template.icon,
      color: template.color,
      sortOrder: template.sortOrder ?? index + 1,
      isPaid: false,
    }));
}

export { resolveFinanceCycle, periodBounds, type FinanceCycle } from './monthPlan';
export {previewAllocation} from './allocationPreview';
