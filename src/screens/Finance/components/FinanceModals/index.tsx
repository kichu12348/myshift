import { useEffect, useState, type ReactElement } from 'react';
import { addMonths, getMonthStartDate, type MonthlyFinanceEntry } from '@/domain';
import { createId } from '@/services';
import { useFinanceStore, useTemplateStore } from '@/store';
import type { FinanceMonthView } from '../../hooks/useFinanceMonth';
import { CopyMonthBudgetModal } from '../CopyMonthBudgetModal';
import { FinanceEntryModal, type EntryDraft } from '../FinanceEntryModal';
import { GrossAndCutoffModal } from '../GrossAndCutoffModal';

export type FinanceModalState =
  | { readonly kind: 'gross' | 'copy' }
  | { readonly kind: 'entry'; readonly entry?: MonthlyFinanceEntry | undefined };

interface FinanceModalsProps {
  readonly modal: FinanceModalState | null;
  readonly view: FinanceMonthView;
  readonly onClose: () => void;
  readonly onError: (message: string) => void;
}

export function FinanceModals({
  modal,
  view,
  onClose,
  onError,
}: FinanceModalsProps): ReactElement | null {
  const [months, setMonths] = useState<string[]>([]);
  const { cycle, filter, monthKey } = view;

  useEffect(() => {
    if (modal?.kind !== 'copy') return undefined;
    let current = true;
    void useFinanceStore
      .getState()
      .getConfiguredMonths()
      .then((keys) => {
        if (current) setMonths(keys);
      });
    return () => {
      current = false;
    };
  }, [modal]);

  if (!modal) return null;

  const run = (action: Promise<void>): void => {
    void action.catch((e: unknown) =>
      onError(e instanceof Error ? e.message : 'Could not update budget'),
    );
  };

  const saveEntry = async (draft: EntryDraft): Promise<void> => {
    const existing = view.entries.find((e) => e.id === draft.id);
    const entry: MonthlyFinanceEntry = {
      id: draft.id ?? createId(),
      monthKey,
      templateId: existing?.templateId ?? null,
      name: draft.name,
      category: draft.category,
      value: draft.value,
      valueMode: draft.valueMode,
      color: draft.color,
      icon: draft.icon,
      paycheckSlot: draft.paycheckSlot,
      isPaid: existing?.isPaid ?? false,
      sortOrder: existing?.sortOrder ?? Math.max(0, ...view.entries.map((e) => e.sortOrder)) + 1,
    };
    await useFinanceStore.getState().upsertMonthlyEntry(monthKey, entry);
  };

  if (modal.kind === 'gross') {
    return (
      <GrossAndCutoffModal
        monthKey={monthKey}
        cycle={cycle}
        filter={filter}
        rate={view.rate}
        shifts={view.shifts}
        weekStartDay={view.weekStartDay}
        onPreview={view.setPreview}
        onClose={onClose}
        onSave={async (settings, patches, rate) => {
          if (rate !== view.rate) {
            if (!view.primary)
              throw new Error('Add a working shift template to set an hourly rate');
            await useTemplateStore.getState().updateTemplate({ ...view.primary, hourlyRate: rate });
          }
          await useFinanceStore.getState().savePaycheckPlan(monthKey, settings, patches);
        }}
      />
    );
  }

  if (modal.kind === 'entry') {
    return (
      <FinanceEntryModal
        visible
        initialEntry={modal.entry}
        checks={view.checks}
        filter={filter}
        currentEffectiveGross={view.gross}
        currentRemainingBalance={view.unallocated}
        onClose={onClose}
        onSave={saveEntry}
        onDelete={(id) => useFinanceStore.getState().deleteMonthlyEntry(monthKey, id)}
      />
    );
  }

  return (
    <CopyMonthBudgetModal
      visible
      currentMonthKey={monthKey}
      previousMonthKey={getMonthStartDate(addMonths(view.month, -1)).slice(0, 7)}
      pastConfiguredMonths={months}
      onCopyFromMonth={(src) => run(useFinanceStore.getState().copyStructureFromMonth(src, monthKey))}
      onResetToTemplates={() =>
        run(useFinanceStore.getState().applyDefaultTemplatesToMonth(monthKey))
      }
      onClose={onClose}
    />
  );
}
