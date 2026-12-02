import type { FeatherIconName } from '@react-native-vector-icons/feather';
import type { FinancePreset, PaycheckSlot, PresetSlot } from '@/domain';

/**
 * Curated list of Feather icon names for bills and paycheck allocations.
 * Checked at compile time against @react-native-vector-icons/feather via satisfies.
 */
export const FINANCE_ICONS = [
  'send',
  'wifi',
  'home',
  'zap',
  'shopping-bag',
  'shield',
  'credit-card',
  'repeat',
  'trending-up',
  'dollar-sign',
  'truck',
  'heart',
  'coffee',
  'gift',
  'briefcase',
  'tag',
] as const satisfies readonly FeatherIconName[];

export type FinanceIconName = (typeof FINANCE_ICONS)[number];

export const DEFAULT_FINANCE_ICON: FinanceIconName = 'tag';

export function isFinanceIconName(value: string): value is FinanceIconName {
  return (FINANCE_ICONS as readonly string[]).includes(value);
}

export function resolveFinanceIcon(name: string): FinanceIconName {
  return isFinanceIconName(name) ? name : DEFAULT_FINANCE_ICON;
}

export function formatPaycheckSlotLabel(slot: PaycheckSlot): string {
  if (slot === 'A') {
    return 'Check A';
  }
  if (slot === 'B') {
    return 'Check B';
  }
  return '3rd Check';
}

export function formatPresetSlotLabel(slot: PresetSlot): string {
  if (slot === 'ALL') {
    return 'Every Check';
  }
  return formatPaycheckSlotLabel(slot);
}

/**
 * Starter recurring presets seeded on first run when finance_presets is empty.
 * Deterministic IDs prevent duplicates across seeding runs.
 */
export const DEFAULT_FINANCE_PRESETS: readonly FinancePreset[] = [
  {
    id: 'preset-a-send-money-home',
    slot: 'A',
    name: 'Send Money Home',
    category: 'remittance',
    valueMode: 'fixed',
    value: 1500,
    icon: 'send',
    color: 'Steel blue',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'preset-a-phone-internet',
    slot: 'A',
    name: 'Phone & Internet',
    category: 'bill',
    valueMode: 'fixed',
    value: 90,
    icon: 'wifi',
    color: 'Sky',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 'preset-b-rent',
    slot: 'B',
    name: 'Rent',
    category: 'bill',
    valueMode: 'fixed',
    value: 1200,
    icon: 'home',
    color: 'Sky',
    sortOrder: 3,
    isActive: true,
  },
  {
    id: 'preset-b-utilities',
    slot: 'B',
    name: 'Utilities',
    category: 'bill',
    valueMode: 'fixed',
    value: 120,
    icon: 'zap',
    color: 'Amber',
    sortOrder: 4,
    isActive: true,
  },
  {
    id: 'preset-b-groceries',
    slot: 'B',
    name: 'Groceries',
    category: 'bill',
    valueMode: 'fixed',
    value: 350,
    icon: 'shopping-bag',
    color: 'Green',
    sortOrder: 5,
    isActive: true,
  },
  {
    id: 'preset-c-extra-savings',
    slot: 'C',
    name: 'Extra Savings',
    category: 'savings',
    valueMode: 'fixed',
    value: 500,
    icon: 'shield',
    color: 'Green',
    sortOrder: 6,
    isActive: true,
  },
] as const;
