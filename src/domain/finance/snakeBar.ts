import { DAYS_PER_WEEK } from '../calendar';
import { compareLocalDates, getDayOfWeek } from '../dates';
import type { WeekStart } from '../types/calendar';
import type { LocalDate } from '../types/dates';
import type { CalendarDayCheckMeta, CalendarDayCheckPosition, FinanceCheck } from './types';

export interface CalendarDayCheckOptions {
  readonly colIndex?: number | undefined;
  readonly weekStart?: WeekStart | undefined;
  readonly daysPerWeek?: number | undefined;
}

/**
 * Returns the check owning `date` (if any), its segment position ('single' | 'start' | 'middle' | 'end'),
 * and week row-boundary flags (`isRowStart`, `isRowEnd`) so multi-week snake bars wrap cleanly.
 */
export function getCalendarDayCheckMeta(
  date: LocalDate,
  checks: readonly FinanceCheck[],
  options?: CalendarDayCheckOptions,
): CalendarDayCheckMeta | null {
  const owner = checks.find(
    (check) =>
      compareLocalDates(date, check.startDate) >= 0 &&
      compareLocalDates(date, check.endDate) <= 0,
  );
  if (owner === undefined) {
    return null;
  }

  let position: CalendarDayCheckPosition;
  if (owner.startDate === owner.endDate) {
    position = 'single';
  } else if (date === owner.startDate) {
    position = 'start';
  } else if (date === owner.endDate) {
    position = 'end';
  } else {
    position = 'middle';
  }

  const daysPerWeek = options?.daysPerWeek ?? DAYS_PER_WEEK;
  let colIndex: number;
  if (options?.colIndex !== undefined) {
    colIndex = options.colIndex;
  } else {
    const dow = getDayOfWeek(date);
    const weekStart = options?.weekStart ?? 0;
    colIndex = (((dow - weekStart) % daysPerWeek) + daysPerWeek) % daysPerWeek;
  }

  return {
    check: owner,
    position,
    isRowStart: colIndex === 0,
    isRowEnd: colIndex === daysPerWeek - 1,
  };
}
