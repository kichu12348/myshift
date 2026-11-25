import type { ReactElement } from 'react';
import { TextButton } from '@/components';
import { FinanceSegments } from '@/components/FinanceSegments';
import type {
  FinanceCycle,
  LocalDate,
  PaycheckViewFilter,
  PayCycleSettings,
  PayPeriodOverride,
  ResolvedShift,
} from '@/domain';
import { useGrossCutoffDraft } from '@/screens/Finance/hooks/useGrossCutoffDraft';
import { FinanceSheet } from '../FinanceSheet';
import { EarningsSourceCard } from './components/EarningsSourceCard';
import { PayPeriodDatesCard } from './components/PayPeriodDatesCard';

export interface GrossAndCutoffModalProps {
  monthKey: string;
  cycle: FinanceCycle;
  filter: PaycheckViewFilter;
  rate: number;
  shifts: readonly ResolvedShift[];
  weekStartDay: 'sunday' | 'monday';
  onPreview: (range: { start: LocalDate; end: LocalDate } | null) => void;
  onSave: (
    settings: PayCycleSettings,
    patches: Record<string, PayPeriodOverride>,
    rate: number,
  ) => Promise<void>;
  onClose: () => void;
}

const frequencies = [
  { label: 'Monthly', value: 'monthly' },
  { label: 'Bi-Weekly', value: 'biweekly' },
  { label: 'Semi-Monthly', value: 'semimonthly' },
] as const;

export function GrossAndCutoffModal(props: GrossAndCutoffModalProps): ReactElement {
  const draft = useGrossCutoffDraft(props);

  return (
    <FinanceSheet
      title="Gross Pay & Cutoff"
      subtitle="Configure shift earnings calculation and payday cycle."
      onClose={props.onClose}
      saveLabel="Save Override"
      onSave={() => void draft.save()}
      disabled={!draft.canSave}
      error={draft.error}
      footer={<TextButton label="Cancel" tone="muted" onPress={props.onClose} />}
    >
      <FinanceSegments
        label="Pay Frequency"
        showLabel
        options={frequencies}
        value={draft.frequency}
        onChange={draft.changeFrequency}
      />
      {draft.periods.length > 1 &&
        (props.filter === 'all' || draft.frequency !== props.cycle.settings.payFrequency) && (
          <FinanceSegments
            label="Edit paycheck"
            value={draft.period.paycheckIndex}
            onChange={draft.setSelected}
            options={draft.periods.map((per) => ({
              label: 'P' + per.paycheckIndex,
              value: per.paycheckIndex,
            }))}
          />
        )}
      <EarningsSourceCard
        manual={draft.manual}
        onMode={(m) => draft.patch({ manualGrossOverride: m ? draft.earnings.autoGrossPay : null })}
        gross={draft.gross}
        onGross={draft.setGross}
        rate={draft.rate}
        onRate={draft.setRate}
        threshold={draft.threshold}
        onThreshold={draft.setThreshold}
        multiplier={draft.multiplier}
        onMultiplier={draft.setMultiplier}
        earnings={draft.earnings}
      />
      <PayPeriodDatesCard
        period={draft.period}
        frequency={draft.frequency}
        anchor={draft.anchor}
        onAnchor={draft.setAnchor}
        onChange={draft.patch}
        custom={draft.customDates}
      />
    </FinanceSheet>
  );
}
