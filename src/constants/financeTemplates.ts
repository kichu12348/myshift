import type { FeatherIconName } from '@react-native-vector-icons/feather';
import type { FinanceCheckTemplate, FinanceTemplateItem } from '@/domain';

/**
 * Curated list of Feather icon names for bills and allocations.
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

export interface FinanceColorOption {
  readonly key: string;
  readonly label: string;
}

export const FINANCE_COLOR_OPTIONS: readonly FinanceColorOption[] = [
  { key: 'blue', label: 'Blue' },
  { key: 'sky', label: 'Sky' },
  { key: 'purple', label: 'Purple' },
  { key: 'emerald', label: 'Emerald' },
  { key: 'amber', label: 'Amber' },
  { key: 'orange', label: 'Orange' },
  { key: 'rose', label: 'Rose' },
] as const;

export const DEFAULT_FINANCE_COLOR = 'blue';

export function isFinanceIconName(value: string): value is FinanceIconName {
  return (FINANCE_ICONS as readonly string[]).includes(value);
}

export function resolveFinanceIcon(name: string): FinanceIconName {
  return isFinanceIconName(name) ? name : DEFAULT_FINANCE_ICON;
}

/**
 * Two editable starter templates seeded on first load when finance_check_templates is empty.
 */
export const DEFAULT_FINANCE_CHECK_TEMPLATES: readonly FinanceCheckTemplate[] = [
  {
    id: 'template-paycheck-1',
    name: 'Paycheck 1',
    color: 'purple',
    defaultDurationDays: 14,
    defaultStartDay: null,
    defaultEndDay: null,
    sortOrder: 1,
  },
  {
    id: 'template-paycheck-2',
    name: 'Paycheck 2',
    color: 'blue',
    defaultDurationDays: 14,
    defaultStartDay: null,
    defaultEndDay: null,
    sortOrder: 2,
  },
];

export const DEFAULT_FINANCE_TEMPLATE_ITEMS: readonly FinanceTemplateItem[] = [
  {
    id: 'template-item-p1-send-home',
    templateId: 'template-paycheck-1',
    name: 'Send Money Home',
    category: 'remittance',
    valueMode: 'fixed',
    value: 1500,
    icon: 'send',
    color: 'purple',
    sortOrder: 1,
  },
  {
    id: 'template-item-p1-phone',
    templateId: 'template-paycheck-1',
    name: 'Phone',
    category: 'bill',
    valueMode: 'fixed',
    value: 90,
    icon: 'wifi',
    color: 'blue',
    sortOrder: 2,
  },
  {
    id: 'template-item-p2-rent',
    templateId: 'template-paycheck-2',
    name: 'Rent',
    category: 'bill',
    valueMode: 'fixed',
    value: 1200,
    icon: 'home',
    color: 'blue',
    sortOrder: 1,
  },
  {
    id: 'template-item-p2-utilities',
    templateId: 'template-paycheck-2',
    name: 'Utilities',
    category: 'bill',
    valueMode: 'fixed',
    value: 120,
    icon: 'zap',
    color: 'amber',
    sortOrder: 2,
  },
  {
    id: 'template-item-p2-groceries',
    templateId: 'template-paycheck-2',
    name: 'Groceries',
    category: 'bill',
    valueMode: 'fixed',
    value: 350,
    icon: 'shopping-bag',
    color: 'emerald',
    sortOrder: 3,
  },
];
