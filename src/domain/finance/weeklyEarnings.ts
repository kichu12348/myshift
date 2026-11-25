import { getWeekStartDate } from '../calendar';
import { computeShiftDurationMinutes } from '../stats';
import type { ResolvedShift } from '../types';
import { DEFAULT_PAY_CYCLE_SETTINGS } from './payPeriods';
import type { PayPeriodEarnings, PayPeriodWindow } from './types';

export interface WeeklyEarningsOptions {
  readonly period: PayPeriodWindow;
  readonly allShifts: readonly ResolvedShift[];
  readonly baseHourlyRate: number;
  readonly overtimeMultiplier?: number;
  readonly weeklyOvertimeThresholdHours?: number;
  readonly weekStartDay: 'monday' | 'sunday';
  readonly referenceNow?: Date;
}

export function computeWeeklyEarnings({
  period,
  allShifts,
  baseHourlyRate,
  weekStartDay,
  referenceNow,
  overtimeMultiplier = DEFAULT_PAY_CYCLE_SETTINGS.overtimeMultiplier,
  weeklyOvertimeThresholdHours = DEFAULT_PAY_CYCLE_SETTINGS.weeklyOvertimeThresholdHours,
}: WeeklyEarningsOptions): PayPeriodEarnings {
  if (
    !Number.isFinite(baseHourlyRate) ||
    baseHourlyRate < 0 ||
    !Number.isFinite(overtimeMultiplier) ||
    overtimeMultiplier <= 0 ||
    !Number.isFinite(weeklyOvertimeThresholdHours) ||
    weeklyOvertimeThresholdHours <= 0
  ) {
    throw new RangeError('Invalid hourly rate or overtime settings');
  }
  const weeklyMinutes = new Map<string, number>();
  let workingShiftCount = 0;
  for (const shift of allShifts) {
    if (shift.isOff || shift.date < period.startDate || shift.date > period.endDate) continue;
    const { grossMinutes, netMinutes } = computeShiftDurationMinutes(shift, referenceNow);
    if (grossMinutes === 0) continue;
    const week = getWeekStartDate(shift.date, weekStartDay === 'monday' ? 1 : 0);
    weeklyMinutes.set(week, (weeklyMinutes.get(week) ?? 0) + netMinutes);
    workingShiftCount++;
  }
  let regularMinutes = 0;
  let overtimeMinutes = 0;
  for (const minutes of weeklyMinutes.values()) {
    const regular = Math.min(minutes, weeklyOvertimeThresholdHours * 60);
    regularMinutes += regular;
    overtimeMinutes += minutes - regular;
  }
  const regularHours = regularMinutes / 60;
  const overtimeHours = overtimeMinutes / 60;
  const regularCents = Math.round(regularHours * baseHourlyRate * 100);
  const overtimeCents = Math.round(overtimeHours * baseHourlyRate * overtimeMultiplier * 100);
  return {
    regularHours,
    overtimeHours,
    totalHours: (regularMinutes + overtimeMinutes) / 60,
    workingShiftCount,
    regularPay: regularCents / 100,
    overtimePay: overtimeCents / 100,
    autoGrossPay: (regularCents + overtimeCents) / 100,
  };
}
