import { isLocalDate } from '../dates';
import { toCents } from './money';
import type {
  FinanceAllocationFields,
  FinanceBackup,
  FinanceCategory,
  FinancePreset,
  FinanceSettings,
  FinanceValueMode,
  Paycheck,
  PaycheckItem,
  PaycheckSlot,
  PresetSlot,
} from './types';

export const FINANCE_PALETTE_KEYS = [
  'Amber',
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

export function normalizedName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isPaycheckSlot(value: unknown): value is PaycheckSlot {
  return value === 'A' || value === 'B' || value === 'C';
}

export function isPresetSlot(value: unknown): value is PresetSlot {
  return value === 'A' || value === 'B' || value === 'C' || value === 'ALL';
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

export function isFinanceSettings(value: unknown): value is FinanceSettings {
  if (!isRecord(value)) {
    return false;
  }
  return (
    value['id'] === 'default' &&
    typeof value['anchorPaydayDate'] === 'string' &&
    isLocalDate(value['anchorPaydayDate']) &&
    isValidMoney(value['defaultPaycheckAmount'])
  );
}

export function isFinancePreset(value: unknown): value is FinancePreset {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isNonEmptyString(value['id']) &&
    isPresetSlot(value['slot']) &&
    typeof value['sortOrder'] === 'number' &&
    Number.isInteger(value['sortOrder']) &&
    typeof value['isActive'] === 'boolean' &&
    isFinanceAllocationFields(value)
  );
}

export function isPaycheck(value: unknown): value is Paycheck {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value['paycheckKey'] === 'string' &&
    isLocalDate(value['paycheckKey']) &&
    isPaycheckSlot(value['slot']) &&
    isValidMoney(value['amount']) &&
    typeof value['isCustomAmount'] === 'boolean' &&
    typeof value['isInitialized'] === 'boolean'
  );
}

export function isPaycheckItem(value: unknown): value is PaycheckItem {
  if (!isRecord(value)) {
    return false;
  }
  const presetId = value['presetId'];
  return (
    isNonEmptyString(value['id']) &&
    typeof value['paycheckKey'] === 'string' &&
    isLocalDate(value['paycheckKey']) &&
    (presetId === null || isNonEmptyString(presetId)) &&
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
  const settings = value['settings'];
  const presets = value['presets'];
  const paychecks = value['paychecks'];
  const items = value['items'];

  if (settings !== null && !isFinanceSettings(settings)) {
    return false;
  }
  if (!Array.isArray(presets) || !presets.every(isFinancePreset)) {
    return false;
  }
  if (!Array.isArray(paychecks) || !paychecks.every(isPaycheck)) {
    return false;
  }
  if (!Array.isArray(items) || !items.every(isPaycheckItem)) {
    return false;
  }

  const paycheckKeys = new Set(paychecks.map((p) => p.paycheckKey));
  if (paycheckKeys.size !== paychecks.length) {
    return false;
  }
  if (!items.every((item) => paycheckKeys.has(item.paycheckKey))) {
    return false;
  }
  if (new Set(items.map((item) => item.id)).size !== items.length) {
    return false;
  }
  if (new Set(presets.map((preset) => preset.id)).size !== presets.length) {
    return false;
  }

  const slotNameKeys = new Set(
    presets.filter((p) => p.isActive).map((p) => `${p.slot}:${normalizedName(p.name)}`),
  );
  const activePresetsCount = presets.filter((p) => p.isActive).length;
  return slotNameKeys.size === activePresetsCount;
}
