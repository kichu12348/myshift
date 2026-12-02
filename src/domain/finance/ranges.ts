import { addMonths, getMonthEndDate, getMonthStartDate, getYearMonth } from '../calendar';
import { addDays, compareLocalDates, formatLocalDate, isLocalDate, parseLocalDate } from '../dates';
import type { LocalDate } from '../types/dates';
import { DEFAULT_CHECK_DURATION_DAYS } from './money';
import type { FinanceCheck, FinanceCheckTemplate, SuggestedCheckRange } from './types';

export function sortChecksChronologically(checks: readonly FinanceCheck[]): FinanceCheck[] {
  return [...checks].sort(
    (a, b) =>
      compareLocalDates(a.startDate, b.startDate) ||
      compareLocalDates(a.endDate, b.endDate) ||
      a.sortOrder - b.sortOrder ||
      a.id.localeCompare(b.id),
  );
}

export function isValidDateRange(startDate: LocalDate, endDate: LocalDate): boolean {
  return (
    isLocalDate(startDate) && isLocalDate(endDate) && compareLocalDates(startDate, endDate) <= 0
  );
}

/**
 * Returns the first existing check whose inclusive [startDate, endDate] range overlaps
 * [startDate, endDate], optionally excluding one check (when editing existing check dates).
 */
export function findOverlappingCheck(
  startDate: LocalDate,
  endDate: LocalDate,
  existing: readonly FinanceCheck[],
  excludeCheckId?: string,
): FinanceCheck | null {
  const sorted = sortChecksChronologically(existing);
  for (const check of sorted) {
    if (excludeCheckId !== undefined && check.id === excludeCheckId) {
      continue;
    }
    if (
      compareLocalDates(startDate, check.endDate) <= 0 &&
      compareLocalDates(endDate, check.startDate) >= 0
    ) {
      return check;
    }
  }
  return null;
}

/**
 * Returns true if candidate [startDate, endDate] overlaps any existing check (excluding excludeCheckId)
 * or if startDate > endDate.
 */
export function hasDateRangeOverlap(
  startDate: LocalDate,
  endDate: LocalDate,
  existing: readonly FinanceCheck[],
  excludeCheckId?: string,
): boolean {
  if (!isValidDateRange(startDate, endDate)) {
    return true;
  }
  return findOverlappingCheck(startDate, endDate, existing, excludeCheckId) !== null;
}

export type CheckSelectionMode = 'create' | 'edit';

/**
 * Returns whether `date` can be selected in the check calendar:
 * - In 'create' mode when checks exist, all dates <= latestCheck.endDate are locked (returns false).
 * - In 'edit' mode, dates overlapping other checks (excluding `excludeCheckId`) return false.
 */
export function isDateSelectableForCheck(
  date: LocalDate,
  checks: readonly FinanceCheck[],
  mode: CheckSelectionMode,
  excludeCheckId?: string,
): boolean {
  if (!isLocalDate(date)) {
    return false;
  }
  if (mode === 'create') {
    const sorted = sortChecksChronologically(checks);
    const latest = sorted[sorted.length - 1];
    if (latest !== undefined && compareLocalDates(date, latest.endDate) <= 0) {
      return false;
    }
    return true;
  }
  return findOverlappingCheck(date, date, checks, excludeCheckId) === null;
}

/**
 * Clamps desiredEndDate so it never touches or crosses the next existing check after startDate.
 */
export function clampEndDateToNextCheck(
  startDate: LocalDate,
  desiredEndDate: LocalDate,
  existing: readonly FinanceCheck[],
  excludeCheckId?: string,
): { readonly endDate: LocalDate; readonly clampedBy: FinanceCheck | null } {
  const sorted = sortChecksChronologically(existing);
  const nextCheck = sorted.find(
    (check) =>
      (excludeCheckId === undefined || check.id !== excludeCheckId) &&
      compareLocalDates(check.startDate, startDate) > 0,
  );

  if (nextCheck !== undefined && compareLocalDates(desiredEndDate, nextCheck.startDate) >= 0) {
    const candidateEnd = addDays(nextCheck.startDate, -1);
    return {
      endDate: compareLocalDates(candidateEnd, startDate) >= 0 ? candidateEnd : startDate,
      clampedBy: nextCheck,
    };
  }

  return { endDate: desiredEndDate, clampedBy: null };
}

function resolveEmptyChecksRange(
  referenceDate: LocalDate,
  template?: Pick<
    FinanceCheckTemplate,
    'defaultDurationDays' | 'defaultStartDay' | 'defaultEndDay'
  > | null,
): SuggestedCheckRange {
  const ym = getYearMonth(referenceDate);
  const monthLast = parseLocalDate(getMonthEndDate(ym)).day;
  const duration = Math.max(1, template?.defaultDurationDays ?? DEFAULT_CHECK_DURATION_DAYS);

  if (template?.defaultStartDay != null) {
    const startDay = Math.min(Math.max(1, template.defaultStartDay), monthLast);
    const startDate = formatLocalDate(ym.year, ym.month, startDay);
    if (template.defaultEndDay != null) {
      if (template.defaultEndDay >= template.defaultStartDay) {
        const endDay = Math.min(template.defaultEndDay, monthLast);
        return { startDate, endDate: formatLocalDate(ym.year, ym.month, endDay) };
      }
      const nextYm = addMonths(ym, 1);
      const nextLast = parseLocalDate(getMonthEndDate(nextYm)).day;
      const endDay = Math.min(Math.max(1, template.defaultEndDay), nextLast);
      return { startDate, endDate: formatLocalDate(nextYm.year, nextYm.month, endDay) };
    }
    return { startDate, endDate: addDays(startDate, duration - 1) };
  }

  const startDate = getMonthStartDate(ym);
  if (template?.defaultEndDay != null) {
    const endDay = Math.min(Math.max(1, template.defaultEndDay), monthLast);
    return { startDate, endDate: formatLocalDate(ym.year, ym.month, endDay) };
  }
  return { startDate, endDate: addDays(startDate, duration - 1) };
}

/**
 * Computes the next non-overlapping check date range chained at latestCheck.endDate + 1,
 * or starting from the 1st of the current month (or template fixed days) when no checks exist yet.
 */
export function suggestNextCheckRange(
  checks: readonly FinanceCheck[],
  referenceDate: LocalDate,
  template?: Pick<
    FinanceCheckTemplate,
    'defaultDurationDays' | 'defaultStartDay' | 'defaultEndDay'
  > | null,
): SuggestedCheckRange {
  const sorted = sortChecksChronologically(checks);
  const latest = sorted[sorted.length - 1];
  if (latest === undefined) {
    return resolveEmptyChecksRange(referenceDate, template);
  }

  const suggestedStart = addDays(latest.endDate, 1);
  const duration = Math.max(1, template?.defaultDurationDays ?? DEFAULT_CHECK_DURATION_DAYS);
  const rawEnd = addDays(suggestedStart, duration - 1);
  const { endDate } = clampEndDateToNextCheck(suggestedStart, rawEnd, sorted);

  return { startDate: suggestedStart, endDate };
}

/**
 * Computes a valid non-overlapping range starting at a user-tapped date,
 * clamped before the next scheduled check if needed.
 */
export function suggestRangeFromStartDate(
  startDate: LocalDate,
  existing: readonly FinanceCheck[],
  durationDays?: number | null,
  excludeCheckId?: string,
): SuggestedCheckRange {
  const duration = Math.max(1, durationDays ?? DEFAULT_CHECK_DURATION_DAYS);
  const rawEnd = addDays(startDate, duration - 1);
  const { endDate } = clampEndDateToNextCheck(startDate, rawEnd, existing, excludeCheckId);
  return { startDate, endDate };
}
