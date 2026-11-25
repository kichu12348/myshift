import { addMonths, getMonthEndDate } from '../calendar';
import { addDays, daysBetween, formatLocalDate, isLocalDate, parseLocalDate } from '../dates';
import type { LocalDate, YearMonth } from '../types';
import type {
  PaycheckIndex,
  PaycheckSlot,
  PayCycleSettings,
  PayFrequency,
  PayPeriodOverride,
  PayPeriodWindow,
} from './types';

export const DEFAULT_PAY_CYCLE_SETTINGS: PayCycleSettings = {
  payFrequency: 'monthly',
  anchorPaydayDate: '',
  overtimeMultiplier: 1.5,
  weeklyOvertimeThresholdHours: 40,
};

export function isPaycheckSlot(value: unknown): value is PaycheckSlot {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

export function isPayFrequency(value: unknown): value is PayFrequency {
  return value === 'monthly' || value === 'biweekly' || value === 'semimonthly';
}

function positive(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function isValidPayCycleSettings(settings: {
  payFrequency: unknown;
  anchorPaydayDate: unknown;
  overtimeMultiplier: unknown;
  weeklyOvertimeThresholdHours: unknown;
}): boolean {
  return (
    isPayFrequency(settings.payFrequency) &&
    typeof settings.anchorPaydayDate === 'string' &&
    (isLocalDate(settings.anchorPaydayDate) ||
      (settings.anchorPaydayDate === '' && settings.payFrequency !== 'biweekly')) &&
    positive(settings.overtimeMultiplier) &&
    positive(settings.weeklyOvertimeThresholdHours)
  );
}

export function isPayPeriodKey(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2]):p[123]$/.test(value);
}

function validOptionalDate(value: unknown): boolean {
  return value == null || (typeof value === 'string' && isLocalDate(value));
}

function isPayPeriodOverride(value: unknown): value is PayPeriodOverride {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const start = 'startDate' in value ? value.startDate : null;
  const end = 'endDate' in value ? value.endDate : null;
  const payday = 'paydayDate' in value ? value.paydayDate : null;
  const gross = 'manualGrossOverride' in value ? value.manualGrossOverride : null;
  return (
    validOptionalDate(start) &&
    validOptionalDate(end) &&
    validOptionalDate(payday) &&
    !(typeof start === 'string' && typeof end === 'string' && start > end) &&
    (gross === null || (typeof gross === 'number' && Number.isFinite(gross) && gross >= 0))
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isPeriodOverrideMap(
  value: unknown,
  monthKey: string,
): value is Record<string, PayPeriodOverride> {
  if (!isRecord(value)) return false;
  return Object.entries(value).every(
    ([key, override]) =>
      isPayPeriodKey(key) && key.startsWith(monthKey + ':') && isPayPeriodOverride(override),
  );
}

export function monthlyCutoff(month: YearMonth, day: number): LocalDate {
  return formatLocalDate(
    month.year,
    month.month,
    Math.min(day, parseLocalDate(getMonthEndDate(month)).day),
  );
}

const BIWEEKLY_DAYS = 14;
const indices: readonly PaycheckIndex[] = [1, 2, 3];

function workWindows(
  first: LocalDate,
  frequency: PayFrequency,
  anchor: string,
  cutoff: number,
): [LocalDate, LocalDate][] {
  const month = parseLocalDate(first);
  const last = getMonthEndDate(month);
  if (frequency === 'monthly') {
    return [
      [addDays(monthlyCutoff(addMonths(month, -1), cutoff), 1), monthlyCutoff(month, cutoff)],
    ];
  }
  if (frequency === 'semimonthly')
    return [
      [first, addDays(first, 14)],
      [addDays(first, 15), last],
    ];
  if (!isLocalDate(anchor)) throw new RangeError('Biweekly pay requires a valid anchor payday');
  const firstPayday = addDays(
    anchor,
    BIWEEKLY_DAYS * Math.ceil(daysBetween(anchor, first) / BIWEEKLY_DAYS),
  );
  const windows: [LocalDate, LocalDate][] = [];
  for (let payday = firstPayday; payday <= last; payday = addDays(payday, BIWEEKLY_DAYS)) {
    windows.push([addDays(payday, 1 - BIWEEKLY_DAYS), payday]);
  }
  return windows;
}

export function generatePayPeriodsForMonth(
  monthKey: string,
  payFrequency: PayFrequency,
  anchorPaydayDate = '',
  monthlyCutoffDay = 31,
  overrides: Readonly<Record<string, PayPeriodOverride>> = {},
): PayPeriodWindow[] {
  const first = monthKey + '-01';
  if (!isLocalDate(first) || !isPayFrequency(payFrequency))
    throw new RangeError('Invalid pay month or frequency');
  if (!Number.isInteger(monthlyCutoffDay) || monthlyCutoffDay < 1 || monthlyCutoffDay > 31)
    throw new RangeError('Invalid monthly cutoff day');
  return workWindows(first, payFrequency, anchorPaydayDate, monthlyCutoffDay).map(
    ([start, end], i) => {
      const paycheckIndex = indices[i];
      if (!paycheckIndex) throw new RangeError('Too many paychecks in month');
      const periodKey = monthKey + ':p' + paycheckIndex;
      const override = overrides[periodKey] ?? {};
      const startDate = override.startDate ?? start;
      const endDate = override.endDate ?? end;
      if (!isPayPeriodOverride(override) || startDate > endDate)
        throw new RangeError('Invalid override for ' + periodKey);
      const label =
        payFrequency === 'monthly'
          ? new Date(first + 'T00:00:00Z').toLocaleString('en', { month: 'long', timeZone: 'UTC' })
          : 'Paycheck ' + paycheckIndex;
      return {
        periodKey,
        monthKey,
        paycheckIndex,
        label,
        startDate,
        endDate,
        paydayDate: override.paydayDate ?? end,
      };
    },
  );
}
