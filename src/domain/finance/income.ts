import { compareLocalDates } from '../dates';
import { computeMonthlyStats } from '../stats';
import type { ResolvedShift } from '../types/resolvedShift';
import type { Shift } from '../types/shift';
import type { PayRule } from '../types/stats';
import type { ShiftTemplate } from '../types/template';
import { roundCents } from './money';
import type { CheckShiftIncome, FinanceCheck } from './types';

function toResolvedShift(shift: Shift | ResolvedShift): ResolvedShift {
  if ('origin' in shift) {
    return shift;
  }
  return {
    id: shift.id,
    date: shift.date,
    templateId: shift.templateId,
    name: shift.name,
    icon: shift.icon,
    color: shift.color,
    isOff: shift.isOff,
    startsAt: shift.startsAt,
    endsAt: shift.endsAt,
    breakMinutes: shift.breakMinutes,
    notes: shift.notes,
    origin: shift.source,
    rotationId: shift.rotationId,
    reminderOverride: shift.reminderOverride,
  };
}

/**
 * Queries shifts falling inside [check.startDate, check.endDate] and delegates
 * directly to Stats' `computeMonthlyStats` calculator so Finance and Stats always agree.
 */
export function computeCheckShiftIncome(
  check: Pick<FinanceCheck, 'startDate' | 'endDate' | 'manualAmountOverride'>,
  shifts: ReadonlyArray<Shift | ResolvedShift>,
  templatesById: ReadonlyMap<string, ShiftTemplate>,
  payRules?: ReadonlyArray<PayRule>,
): CheckShiftIncome {
  const shiftsInRange = shifts
    .filter(
      (shift) =>
        compareLocalDates(shift.date, check.startDate) >= 0 &&
        compareLocalDates(shift.date, check.endDate) <= 0,
    )
    .map(toResolvedShift);

  const stats = computeMonthlyStats(
    shiftsInRange,
    templatesById,
    payRules !== undefined ? { payRules, scope: 'full-month' } : { scope: 'full-month' },
  );

  const shiftCount = stats.workingShiftCount;
  const totalHours = Math.round((stats.totalNetMinutes / 60) * 100) / 100;
  const autoShiftIncome = roundCents(stats.totalEstimatedEarnings ?? 0);
  const isManualOverride = check.manualAmountOverride !== null;
  const effectiveIncome =
    check.manualAmountOverride !== null ? roundCents(check.manualAmountOverride) : autoShiftIncome;

  return {
    shiftCount,
    totalHours,
    autoShiftIncome,
    effectiveIncome,
    isManualOverride,
  };
}
