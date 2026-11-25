import { useEffect, useState } from 'react';
import {
  computePayPeriodShiftEarnings,
  generatePayPeriodsForMonth,
  isLocalDate,
  isValidPayCycleSettings,
  type FinanceCycle,
  type LocalDate,
  type PaycheckIndex,
  type PaycheckViewFilter,
  type PayCycleSettings,
  type PayFrequency,
  type PayPeriodEarnings,
  type PayPeriodOverride,
  type PayPeriodWindow,
  type ResolvedShift,
} from '@/domain';

interface UseGrossCutoffDraftOptions {
  readonly monthKey: string;
  readonly cycle: FinanceCycle;
  readonly filter: PaycheckViewFilter;
  readonly rate: number;
  readonly shifts: readonly ResolvedShift[];
  readonly weekStartDay: 'sunday' | 'monday';
  readonly onPreview: (range: { start: LocalDate; end: LocalDate } | null) => void;
  readonly onSave: (
    settings: PayCycleSettings,
    patches: Record<string, PayPeriodOverride>,
    rate: number,
  ) => Promise<void>;
  readonly onClose: () => void;
}

export interface UseGrossCutoffDraftResult {
  readonly frequency: PayFrequency;
  readonly anchor: string;
  readonly setAnchor: (date: string) => void;
  readonly periods: readonly PayPeriodWindow[];
  readonly period: PayPeriodWindow;
  readonly setSelected: (index: PaycheckIndex) => void;
  readonly manual: boolean;
  readonly gross: string;
  readonly setGross: (value: string) => void;
  readonly rate: string;
  readonly setRate: (value: string) => void;
  readonly threshold: string;
  readonly setThreshold: (value: string) => void;
  readonly multiplier: string;
  readonly setMultiplier: (value: string) => void;
  readonly earnings: PayPeriodEarnings;
  readonly customDates: boolean;
  readonly busy: boolean;
  readonly error: string | null;
  readonly canSave: boolean;
  readonly patch: (change: PayPeriodOverride) => void;
  readonly changeFrequency: (value: PayFrequency) => void;
  readonly save: () => Promise<void>;
}

export function useGrossCutoffDraft(p: UseGrossCutoffDraftOptions): UseGrossCutoffDraftResult {
  const [frequency, setFrequency] = useState(p.cycle.settings.payFrequency);
  const [anchor, setAnchor] = useState(
    p.cycle.settings.anchorPaydayDate || p.cycle.periods[0]?.paydayDate || p.monthKey + '-01',
  );
  const [selected, setSelected] = useState<PaycheckIndex>(p.filter === 'all' ? 1 : p.filter);
  const [patches, setPatches] = useState<Record<string, PayPeriodOverride>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [rate, setRate] = useState(String(p.rate));
  const [threshold, setThreshold] = useState(String(p.cycle.settings.weeklyOvertimeThresholdHours));
  const [multiplier, setMultiplier] = useState(String(p.cycle.settings.overtimeMultiplier));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const periods = generatePayPeriodsForMonth(p.monthKey, frequency, anchor, p.cycle.cutoff);
  const base = periods.find((per) => per.paycheckIndex === selected) ?? periods[0];
  if (!base) throw new Error('Expected a pay period');
  const key = base.periodKey;
  const saved =
    frequency === p.cycle.settings.payFrequency
      ? p.cycle.overrides[key]
      : p.cycle.savedOverrides[key];
  const override = { ...saved, ...patches[key] };
  const period: PayPeriodWindow = {
    ...base,
    startDate: override.startDate ?? base.startDate,
    endDate: override.endDate ?? base.endDate,
    paydayDate: override.paydayDate ?? base.paydayDate,
  };
  const { startDate, endDate } = period;
  const { onPreview } = p;
  useEffect(() => {
    if (isLocalDate(startDate) && isLocalDate(endDate) && startDate <= endDate)
      onPreview({ start: startDate, end: endDate });
    return () => onPreview(null);
  }, [startDate, endDate, onPreview]);

  const settings: PayCycleSettings = {
    payFrequency: frequency,
    anchorPaydayDate: anchor,
    weeklyOvertimeThresholdHours: Number(threshold),
    overtimeMultiplier: Number(multiplier),
  };
  const validSettings = isValidPayCycleSettings(settings);
  const validRate = rate.trim() !== '' && Number.isFinite(Number(rate)) && Number(rate) >= 0;
  const earnings = computePayPeriodShiftEarnings({
    period,
    allShifts: p.shifts,
    baseHourlyRate: validRate ? Number(rate) : p.rate,
    weekStartDay: p.weekStartDay,
    ...(validSettings ? settings : p.cycle.settings),
  });
  const patch = (change: PayPeriodOverride): void =>
    setPatches((old) => ({ ...old, [key]: { ...old[key], ...change } }));

  const changeFrequency = (value: PayFrequency): void => {
    setFrequency(value);
    setSelected(1);
    setPatches({});
    setAmounts({});
    setError(null);
  };

  const save = async (): Promise<void> => {
    if (busy) return;
    const validKeys = new Set(periods.map((per) => per.periodKey));
    const changes: Record<string, PayPeriodOverride> = Object.fromEntries(
      Object.entries(patches).filter(([id]) => validKeys.has(id)),
    );
    for (const [id, input] of Object.entries(amounts)) {
      if (!validKeys.has(id) || changes[id]?.manualGrossOverride === null) continue;
      if (!input.trim() || !Number.isFinite(Number(input)) || Number(input) < 0) {
        setError('Enter a valid gross amount for ' + (id.split(':')[1]?.toUpperCase() ?? 'period'));
        return;
      }
      changes[id] = { ...changes[id], manualGrossOverride: Number(input) };
    }
    setBusy(true);
    setError(null);
    try {
      await p.onSave(settings, changes, Number(rate));
      p.onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not save pay cycle');
      setBusy(false);
    }
  };

  return {
    frequency,
    anchor,
    setAnchor,
    periods,
    period,
    setSelected,
    manual: override.manualGrossOverride != null,
    gross: amounts[key] ?? String(override.manualGrossOverride ?? earnings.autoGrossPay),
    setGross: (s: string) => setAmounts((old) => ({ ...old, [key]: s })),
    rate,
    setRate,
    threshold,
    setThreshold,
    multiplier,
    setMultiplier,
    earnings,
    customDates:
      override.startDate != null || override.endDate != null || override.paydayDate != null,
    busy,
    error,
    canSave: !busy && validSettings && validRate && startDate <= endDate,
    patch,
    changeFrequency,
    save,
  };
}
