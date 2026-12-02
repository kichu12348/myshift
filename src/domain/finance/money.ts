export const DEFAULT_CHECK_DURATION_DAYS = 14;

/**
 * Converts a dollar value into integer cents using symmetric epsilon nudging
 * to avoid IEEE-754 half-cent truncation (e.g. 1.005 * 100 = 100.49999999999999).
 */
export function toCents(dollars: number): number {
  const sign = dollars < 0 ? -1 : 1;
  return Math.round((dollars + Number.EPSILON * sign) * 100);
}

/**
 * Rounds a dollar amount to the nearest cent.
 */
export function roundCents(dollars: number): number {
  return toCents(dollars) / 100;
}

/**
 * Parses a non-negative currency or percentage text string with up to 2 decimal places.
 */
export function parseAmount(text: string): number | null {
  const trimmed = text.trim();
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) && Number.isSafeInteger(toCents(value)) ? value : null;
}

/**
 * Parses a positive integer within optional inclusive [min, max] bounds, returning null on empty or invalid input.
 */
export function parseOptionalPositiveInt(
  text: string,
  min = 1,
  max = 366,
): number | null {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < min || value > max) {
    return null;
  }
  return value;
}
