import type { ReactElement } from 'react';
import { Button } from '@/components';
import { FinanceSegments } from '@/components/FinanceSegments';
import { FinanceIdentityField } from '@/components/FinanceIdentityField';
import { FinanceAmountField } from '@/components/FinanceAmountField';
import { FinanceTypePicker } from '@/components/FinanceTypePicker';
import { FinanceAppearancePicker } from '@/components/FinanceAppearancePicker';
import type {
  FinanceRuleType,
  MonthlyFinanceEntry,
  PaycheckSlot,
  PaycheckViewFilter,
  PaycheckWaterfall,
} from '@/domain';
import { useFinanceStore, selectFinanceTemplates } from '@/store';
import {
  useFinanceEntryDraft,
  type EntryDraftPayload,
} from '@/screens/Finance/hooks/useFinanceEntryDraft';
import { AllocationBalance } from '../AllocationBalance';
import { FinanceSheet } from '../FinanceSheet';
import { QuickFillStrip } from './components/QuickFillStrip';

export type EntryDraft = EntryDraftPayload;

export interface FinanceEntryModalProps {
  readonly visible: boolean;
  readonly initialEntry?: MonthlyFinanceEntry | null | undefined;
  readonly initialCategory?: FinanceRuleType | undefined;
  readonly checks?: readonly PaycheckWaterfall[];
  readonly filter?: PaycheckViewFilter;
  readonly currentEffectiveGross: number;
  readonly currentRemainingBalance: number;
  readonly onSave: (d: EntryDraft) => void | Promise<void>;
  readonly onDelete?: (id: string) => void | Promise<void>;
  readonly onClose: () => void;
}

export function FinanceEntryModal({
  visible,
  initialEntry,
  initialCategory = 'expense',
  checks = [],
  filter = 'all',
  currentEffectiveGross,
  currentRemainingBalance,
  onSave,
  onDelete,
  onClose,
}: FinanceEntryModalProps): ReactElement | null {
  const templates = useFinanceStore(selectFinanceTemplates);
  const { draft, valid, confirm, busy, error, preview, patch, setCategory, fill, submit } =
    useFinanceEntryDraft({
      initialEntry,
      initialCategory,
      checks,
      filter,
      currentEffectiveGross,
      currentRemainingBalance,
      onSave,
      onDelete,
      onClose,
    });

  if (!visible) return null;
  return (
    <FinanceSheet
      title={initialEntry ? 'Edit Allocation' : 'New Allocation'}
      subtitle="Add a tax, bill or planned cost."
      onClose={onClose}
      saveLabel={initialEntry ? 'Save Changes' : 'Add Allocation'}
      onSave={() => void submit(false)}
      disabled={busy || !valid}
      error={error}
      footer={
        initialEntry && onDelete ? (
          <Button
            label={confirm ? 'Confirm Delete' : 'Delete'}
            variant="danger"
            disabled={busy}
            onPress={() => void submit(true)}
          />
        ) : null
      }
    >
      {!initialEntry && <QuickFillStrip templates={templates} onSelect={fill} />}
      <FinanceTypePicker category={draft.category} onChangeCategory={setCategory} />
      {checks.length > 1 && (
        <FinanceSegments<PaycheckSlot>
          label="Paycheck"
          showLabel
          value={draft.slot}
          onChange={(slot) => patch({ slot })}
          options={[
            { label: 'Every', value: 0 },
            ...checks.map((c) => ({
              label: 'P' + c.period.paycheckIndex,
              value: c.period.paycheckIndex,
            })),
          ]}
        />
      )}
      <FinanceIdentityField
        accessibilityLabel="Item name"
        name={draft.name}
        icon={draft.icon}
        onChangeName={(name) => patch({ name })}
      />
      <FinanceAmountField
        accessibilityLabel="Item amount"
        valueMode={draft.mode}
        onChangeValueMode={(mode) => patch({ mode })}
        value={draft.value}
        onChangeValue={(value) => patch({ value })}
      />
      <AllocationBalance {...preview} />
      <FinanceAppearancePicker
        color={draft.color}
        icon={draft.icon}
        onChangeColor={(color) => patch({ color })}
        onChangeIcon={(icon) => patch({ icon })}
      />
    </FinanceSheet>
  );
}
