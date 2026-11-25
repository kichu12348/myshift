import { isLocalDate } from '../dates';
import { DEFAULT_PAY_CYCLE_SETTINGS, generatePayPeriodsForMonth } from './payPeriods';
import type {
  MonthlyFinanceConfig,
  PayCycleProfile,
  PayCycleSettings,
  PayPeriodOverride,
  PayPeriodWindow,
} from './types';

export interface FinanceCycle {
  readonly settings: PayCycleSettings;
  readonly cutoff: number;
  readonly overrides: Readonly<Record<string, PayPeriodOverride>>;
  readonly savedOverrides: Readonly<Record<string, PayPeriodOverride>>;
  readonly periods: readonly PayPeriodWindow[];
}

export function resolveFinanceCycle(
  monthKey: string,
  profile: PayCycleProfile,
  config?: MonthlyFinanceConfig,
  fallback: PayCycleSettings = DEFAULT_PAY_CYCLE_SETTINGS,
): FinanceCycle {
  const settings = {
    payFrequency: config?.payFrequency ?? fallback.payFrequency,
    anchorPaydayDate:
      config?.anchorPaydayDate || fallback.anchorPaydayDate || profile.anchorPaydayDate,
    overtimeMultiplier: config?.overtimeMultiplier ?? fallback.overtimeMultiplier,
    weeklyOvertimeThresholdHours:
      config?.weeklyOvertimeThresholdHours ?? fallback.weeklyOvertimeThresholdHours,
  };
  const cutoff = profile.isConfigured ? profile.paydayDayOfMonth : 31;
  const overrides = { ...config?.periodOverridesByKey };
  const key = monthKey + ':p1';
  if (settings.payFrequency === 'monthly' && config) {
    overrides[key] = {
      startDate: config.periodStartDate ?? config.customStartDate,
      endDate: config.periodEndDate ?? config.customEndDate,
      paydayDate: config.periodEndDate ?? config.customEndDate,
      manualGrossOverride: config.manualGrossOverride,
      ...overrides[key],
    };
  }
  return {
    settings,
    cutoff,
    overrides,
    savedOverrides: config?.periodOverridesByKey ?? {},
    periods: generatePayPeriodsForMonth(
      monthKey,
      settings.payFrequency,
      settings.anchorPaydayDate,
      cutoff,
      overrides,
    ),
  };
}

export function periodBounds(periods: readonly PayPeriodWindow[]): {
  start: import('../types').LocalDate;
  end: import('../types').LocalDate;
} {
  const start = periods.map((p) => p.startDate).sort()[0];
  const end = periods
    .map((p) => p.endDate)
    .sort()
    .pop();
  if (!start || !end || !isLocalDate(start) || !isLocalDate(end))
    throw new RangeError('Missing pay period dates');
  return { start, end };
}
