import { addDays, daysBetween, formatLocalDate, getDayOfWeek, isLocalDate, parseLocalDate } from '../dates';
import type { LocalDate } from '../types/dates';
import { BIWEEKLY_DAYS, DEFAULT_FINANCE_PAYCHECK_AMOUNT } from './money';
import type { FinanceSettings, PaycheckSlot } from './types';

const FRIDAY_DAY_OF_WEEK = 5;

function assertLocalDate(value: string, label: string): LocalDate {
  if (!isLocalDate(value)) {
    throw new RangeError(`Invalid ${label}: ${value}`);
  }
  return value;
}

/**
 * Adds or subtracts exact 14-day biweekly intervals in UTC calendar dates.
 */
export function stepPayday(paydayDate: string, deltaSteps: number): LocalDate {
  const validDate = assertLocalDate(paydayDate, 'paydayDate');
  if (!Number.isInteger(deltaSteps)) {
    throw new RangeError(`deltaSteps must be an integer, received ${deltaSteps}`);
  }
  return addDays(validDate, deltaSteps * BIWEEKLY_DAYS);
}

/**
 * Classifies a payday into 'A' (1st of month), 'B' (2nd of month), or 'C' (3rd of month)
 * by counting how many biweekly paydays (on the anchorPaydayDate 14-day cadence)
 * fall earlier in the same calendar month as paydayDate.
 */
export function getPaycheckSlotForDate(anchorPaydayDate: string, paydayDate: string): PaycheckSlot {
  const validAnchor = assertLocalDate(anchorPaydayDate, 'anchorPaydayDate');
  const validPayday = assertLocalDate(paydayDate, 'paydayDate');

  const { year, month } = parseLocalDate(validPayday);
  const firstOfMonth = formatLocalDate(year, month, 1);

  const offsetDays = daysBetween(validAnchor, firstOfMonth);
  const remainder = ((offsetDays % BIWEEKLY_DAYS) + BIWEEKLY_DAYS) % BIWEEKLY_DAYS;
  let candidate = remainder === 0 ? firstOfMonth : addDays(firstOfMonth, BIWEEKLY_DAYS - remainder);

  let earlierCount = 0;
  while (candidate < validPayday) {
    const candidateParts = parseLocalDate(candidate);
    if (candidateParts.year !== year || candidateParts.month !== month) {
      break;
    }
    earlierCount += 1;
    candidate = addDays(candidate, BIWEEKLY_DAYS);
  }

  if (earlierCount === 0) {
    return 'A';
  }
  if (earlierCount === 1) {
    return 'B';
  }
  return 'C';
}

/**
 * Returns the most recent or current biweekly payday on or before referenceDate.
 */
export function getNearestPayday(anchorPaydayDate: string, referenceDate: string): LocalDate {
  const validAnchor = assertLocalDate(anchorPaydayDate, 'anchorPaydayDate');
  const validReference = assertLocalDate(referenceDate, 'referenceDate');

  const diffDays = daysBetween(validAnchor, validReference);
  const steps = Math.floor(diffDays / BIWEEKLY_DAYS);
  return stepPayday(validAnchor, steps);
}

/**
 * Returns the most recent Friday on or before referenceDate.
 */
export function getMostRecentFriday(referenceDate: LocalDate): LocalDate {
  const dow = getDayOfWeek(referenceDate);
  const daysSinceFriday = (dow - FRIDAY_DAY_OF_WEEK + 7) % 7;
  return addDays(referenceDate, -daysSinceFriday);
}

/**
 * Builds default FinanceSettings anchored to the most recent Friday.
 */
export function defaultFinanceSettings(referenceDate: LocalDate): FinanceSettings {
  return {
    id: 'default',
    anchorPaydayDate: getMostRecentFriday(referenceDate),
    defaultPaycheckAmount: DEFAULT_FINANCE_PAYCHECK_AMOUNT,
  };
}
