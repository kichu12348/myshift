import { useState } from 'react';
import {
  previewAllocation,
  type FinanceRuleType,
  type FinanceTemplate,
  type FinanceValueMode,
  type MonthlyFinanceEntry,
  type PaycheckSlot,
  type PaycheckViewFilter,
  type PaycheckWaterfall,
} from '@/domain';
import { DEFAULT_SHIFT_COLOR, shiftColorPresets } from '@/theme';

export interface EntryDraftPayload {
  readonly id?: string | undefined;
  readonly name: string;
  readonly category: FinanceRuleType;
  readonly valueMode: FinanceValueMode;
  readonly value: number;
  readonly icon: string;
  readonly color: string;
  readonly paycheckSlot: PaycheckSlot;
  readonly saveAsTemplate: boolean;
}

interface DraftState {
  readonly category: FinanceRuleType;
  readonly name: string;
  readonly slot: PaycheckSlot;
  readonly mode: FinanceValueMode;
  readonly value: string;
  readonly icon: string;
  readonly color: string;
}

const categoryIcons: Record<FinanceRuleType, string> = {
  expense: 'home',
  tax: 'percent',
  remittance: 'tag',
  savings: 'more-horizontal',
};

interface UseFinanceEntryDraftOptions {
  readonly initialEntry?: MonthlyFinanceEntry | null | undefined;
  readonly initialCategory: FinanceRuleType;
  readonly checks: readonly PaycheckWaterfall[];
  readonly filter: PaycheckViewFilter;
  readonly currentEffectiveGross: number;
  readonly currentRemainingBalance: number;
  readonly onSave: (draft: EntryDraftPayload) => void | Promise<void>;
  readonly onDelete?: ((id: string) => void | Promise<void>) | undefined;
  readonly onClose: () => void;
}

export interface UseFinanceEntryDraftResult {
  readonly draft: DraftState;
  readonly valid: boolean;
  readonly confirm: boolean;
  readonly busy: boolean;
  readonly error: string | null;
  readonly preview: { readonly before: number; readonly amount: number; readonly after: number };
  readonly patch: (change: Partial<DraftState>) => void;
  readonly setCategory: (next: FinanceRuleType) => void;
  readonly fill: (template: FinanceTemplate) => void;
  readonly submit: (remove: boolean) => Promise<void>;
}

export function useFinanceEntryDraft({
  initialEntry,
  initialCategory,
  checks,
  filter,
  currentEffectiveGross,
  currentRemainingBalance,
  onSave,
  onDelete,
  onClose,
}: UseFinanceEntryDraftOptions): UseFinanceEntryDraftResult {
  const defaultSlot: PaycheckSlot = filter === 'all' ? 1 : filter;
  const startCategory = initialEntry?.category ?? initialCategory;
  const [draft, setDraft] = useState<DraftState>(() => ({
    category: startCategory,
    name: initialEntry?.name ?? '',
    slot: initialEntry?.paycheckSlot ?? (startCategory === 'tax' ? 0 : defaultSlot),
    mode: initialEntry?.valueMode ?? (startCategory === 'tax' ? 'percentage' : 'fixed'),
    value: initialEntry ? String(initialEntry.value) : '',
    icon: initialEntry?.icon ?? categoryIcons[startCategory],
    color:
      initialEntry?.color ??
      (startCategory === 'tax'
        ? (shiftColorPresets.find((p) => p.name === 'Red')?.light ?? DEFAULT_SHIFT_COLOR)
        : DEFAULT_SHIFT_COLOR),
  }));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patch = (change: Partial<DraftState>): void => setDraft((old) => ({ ...old, ...change }));
  const setCategory = (next: FinanceRuleType): void =>
    patch({
      category: next,
      slot: next === 'tax' ? 0 : draft.category === 'tax' ? defaultSlot : draft.slot,
      mode: next === 'tax' ? 'percentage' : draft.mode,
      icon: !initialEntry && !draft.name ? categoryIcons[next] : draft.icon,
    });
  const fill = (tpl: FinanceTemplate): void =>
    patch({
      category: tpl.category,
      name: tpl.name,
      slot: tpl.paycheckSlot,
      mode: tpl.valueMode,
      value: String(tpl.value),
      icon: tpl.icon,
      color: tpl.color,
    });

  const amount = Number(draft.value);
  const valid = Number.isFinite(amount) && amount >= 0;
  const original = initialEntry
    ? initialEntry.valueMode === 'fixed'
      ? initialEntry.value
      : (currentEffectiveGross * initialEntry.value) / 100
    : 0;
  const before = currentRemainingBalance + original;
  const deduction = valid
    ? draft.mode === 'fixed'
      ? amount
      : (currentEffectiveGross * amount) / 100
    : 0;
  const preview = checks.length
    ? previewAllocation(checks, filter, draft.slot, draft.mode, valid ? amount : 0, initialEntry?.id)
    : { before, amount: deduction, after: before - deduction };

  const submit = async (remove: boolean): Promise<void> => {
    if (busy) return;
    if (remove && !confirm) {
      setConfirm(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (remove && initialEntry) await onDelete?.(initialEntry.id);
      else
        await onSave({
          id: initialEntry?.id,
          paycheckSlot: draft.slot,
          name: draft.name.trim() || 'New Item',
          category: draft.category,
          valueMode: draft.mode,
          value: amount,
          icon: draft.icon,
          color: draft.color,
          saveAsTemplate: false,
        });
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not save allocation');
      setBusy(false);
    }
  };

  return { draft, valid, confirm, busy, error, preview, patch, setCategory, fill, submit };
}
