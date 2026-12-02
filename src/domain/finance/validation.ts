import { compareLocalDates, isLocalDate } from '../dates';
import { toCents } from './money';
import { hasDateRangeOverlap } from './ranges';
import type {
  FinanceAllocationFields,
  FinanceBackup,
  FinanceCategory,
  FinanceCheck,
  FinanceCheckItem,
  FinanceCheckTemplate,
  FinanceTemplateItem,
  FinanceValueMode,
} from './types';

export const FINANCE_PALETTE_KEYS = [
  'blue',
  'purple',
  'emerald',
  'amber',
  'rose',
  'Orange',
  'Red',
  'Steel blue',
  'Sky',
  'Green',
  'Lime',
  'Brown',
  'Slate',
  'accent',
  'primary',
  'secondary',
  'success',
  'warning',
  'danger',
  'info',
] as const;

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidMoney(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    Number.isSafeInteger(toCents(value))
  );
}

function isNullableIntInRange(value: unknown, min: number, max: number): value is number | null {
  if (value === null) {
    return true;
  }
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export function normalizedName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isFinanceCategory(value: unknown): value is FinanceCategory {
  return (
    value === 'bill' ||
    value === 'remittance' ||
    value === 'savings' ||
    value === 'deduction' ||
    value === 'other'
  );
}

export function isFinanceValueMode(value: unknown): value is FinanceValueMode {
  return value === 'fixed' || value === 'percentage';
}

export function isFinanceColor(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (HEX_COLOR_REGEX.test(trimmed)) {
    return true;
  }
  return FINANCE_PALETTE_KEYS.some((key) => key.toLowerCase() === trimmed.toLowerCase());
}

export function isFinanceAllocationFields(value: unknown): value is FinanceAllocationFields {
  if (!isRecord(value)) {
    return false;
  }
  if (!isNonEmptyString(value['name'])) {
    return false;
  }
  if (!isFinanceCategory(value['category'])) {
    return false;
  }
  if (!isFinanceValueMode(value['valueMode'])) {
    return false;
  }
  if (!isValidMoney(value['value'])) {
    return false;
  }
  if (value['valueMode'] === 'percentage' && value['value'] > 100) {
    return false;
  }
  if (!isNonEmptyString(value['icon'])) {
    return false;
  }
  if (!isFinanceColor(value['color'])) {
    return false;
  }
  return true;
}

export function isFinanceCheckTemplate(value: unknown): value is FinanceCheckTemplate {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isNonEmptyString(value['id']) &&
    isNonEmptyString(value['name']) &&
    isFinanceColor(value['color']) &&
    isNullableIntInRange(value['defaultDurationDays'], 1, 366) &&
    isNullableIntInRange(value['defaultStartDay'], 1, 31) &&
    isNullableIntInRange(value['defaultEndDay'], 1, 31) &&
    typeof value['sortOrder'] === 'number' &&
    Number.isInteger(value['sortOrder'])
  );
}

export function isFinanceTemplateItem(value: unknown): value is FinanceTemplateItem {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isNonEmptyString(value['id']) &&
    isNonEmptyString(value['templateId']) &&
    typeof value['sortOrder'] === 'number' &&
    Number.isInteger(value['sortOrder']) &&
    isFinanceAllocationFields(value)
  );
}

export function isFinanceCheck(value: unknown): value is FinanceCheck {
  if (!isRecord(value)) {
    return false;
  }
  const startDate = value['startDate'];
  const endDate = value['endDate'];
  const templateId = value['templateId'];
  const manualOverride = value['manualAmountOverride'];
  if (typeof startDate !== 'string' || !isLocalDate(startDate)) {
    return false;
  }
  if (typeof endDate !== 'string' || !isLocalDate(endDate)) {
    return false;
  }
  if (compareLocalDates(startDate, endDate) > 0) {
    return false;
  }
  return (
    isNonEmptyString(value['id']) &&
    isNonEmptyString(value['name']) &&
    isFinanceColor(value['color']) &&
    (templateId === null || isNonEmptyString(templateId)) &&
    (manualOverride === null || isValidMoney(manualOverride)) &&
    typeof value['sortOrder'] === 'number' &&
    Number.isInteger(value['sortOrder'])
  );
}

export function isFinanceCheckItem(value: unknown): value is FinanceCheckItem {
  if (!isRecord(value)) {
    return false;
  }
  const templateItemId = value['templateItemId'];
  return (
    isNonEmptyString(value['id']) &&
    isNonEmptyString(value['checkId']) &&
    (templateItemId === null || isNonEmptyString(templateItemId)) &&
    typeof value['isPaid'] === 'boolean' &&
    typeof value['sortOrder'] === 'number' &&
    Number.isInteger(value['sortOrder']) &&
    isFinanceAllocationFields(value)
  );
}

export function isFinanceBackup(value: unknown): value is FinanceBackup {
  if (!isRecord(value)) {
    return false;
  }
  const checkTemplates = value['checkTemplates'];
  const templateItems = value['templateItems'];
  const checks = value['checks'];
  const checkItems = value['checkItems'];

  if (!Array.isArray(checkTemplates) || !checkTemplates.every(isFinanceCheckTemplate)) {
    return false;
  }
  if (!Array.isArray(templateItems) || !templateItems.every(isFinanceTemplateItem)) {
    return false;
  }
  if (!Array.isArray(checks) || !checks.every(isFinanceCheck)) {
    return false;
  }
  if (!Array.isArray(checkItems) || !checkItems.every(isFinanceCheckItem)) {
    return false;
  }

  const templateIds = new Set(checkTemplates.map((t) => t.id));
  if (templateIds.size !== checkTemplates.length) {
    return false;
  }
  if (
    new Set(templateItems.map((i) => i.id)).size !== templateItems.length ||
    !templateItems.every((i) => templateIds.has(i.templateId))
  ) {
    return false;
  }

  const checkIds = new Set(checks.map((c) => c.id));
  if (checkIds.size !== checks.length) {
    return false;
  }
  if (
    new Set(checkItems.map((i) => i.id)).size !== checkItems.length ||
    !checkItems.every((i) => checkIds.has(i.checkId))
  ) {
    return false;
  }

  for (const check of checks) {
    if (hasDateRangeOverlap(check.startDate, check.endDate, checks, check.id)) {
      return false;
    }
  }

  return true;
}
