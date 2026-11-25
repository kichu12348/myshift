import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_APP_SETTINGS,
  addMonths,
  getMonthStartDate,
  getYearMonth,
  resolveFinanceCycle,
  periodBounds,
  computeMonthAggregateWaterfall,
  computePayPeriodShiftEarnings,
  type LocalDate,
  type MonthlyFinanceEntry,
  type PayPeriodEarnings,
  type YearMonth,
} from '@/domain';
import { useToday } from '@/hooks';
import {
  useFinanceStore,
  useSettingsStore,
  useTemplateStore,
  selectTemplates,
  selectPayCycleProfile,
} from '@/store';
import { usePayPeriodShifts } from './usePayPeriodShifts';

const EMPTY_ENTRIES: readonly MonthlyFinanceEntry[] = [];
export function useFinanceMonth(initialMonth?: YearMonth) {
  const today = useToday();
  const [month, setMonth] = useState(() => initialMonth ?? getYearMonth(today));
  const monthKey = getMonthStartDate(month).slice(0, 7);
  const nextKey = getMonthStartDate(addMonths(month, 1)).slice(0, 7);
  const profile = useFinanceStore(selectPayCycleProfile);
  const config = useFinanceStore((s) => s.monthlyConfigs[monthKey]);
  const nextConfig = useFinanceStore((s) => s.monthlyConfigs[nextKey]);
  const entries = useFinanceStore((s) => s.monthlyEntries[monthKey] ?? EMPTY_ENTRIES);
  const requested = useFinanceStore((s) => s.activePaycheckFilter);
  const weekStartDay =
    useSettingsStore((s) => s.settings?.weekStart ?? DEFAULT_APP_SETTINGS.weekStart) === 1
      ? ('monday' as const)
      : ('sunday' as const);
  const templates = useTemplateStore(selectTemplates);
  const primary =
    templates.find((t) => !t.isOff && (t.hourlyRate ?? 0) > 0) ?? templates.find((t) => !t.isOff);
  const rate = primary?.hourlyRate ?? 0;
  useEffect(() => {
    void useFinanceStore.getState().loadMonthData(monthKey, nextKey);
  }, [monthKey, nextKey]);
  const cycle = useMemo(
    () => resolveFinanceCycle(monthKey, profile, config),
    [monthKey, profile, config],
  );
  const next = useMemo(
    () => resolveFinanceCycle(nextKey, profile, nextConfig, cycle.settings),
    [nextKey, profile, nextConfig, cycle.settings],
  );
  const bounds = periodBounds(cycle.periods);
  const [preview, setPreview] = useState<{ start: LocalDate; end: LocalDate } | null>(null);
  const shifts = usePayPeriodShifts(
    preview && preview.start < bounds.start ? preview.start : bounds.start,
    preview && preview.end > bounds.end ? preview.end : bounds.end,
  );
  const { aggregate, earnings } = useMemo(() => {
    const earnings = new Map<string, PayPeriodEarnings>();
    const inputs = cycle.periods.map((period, i) => {
      const pay = computePayPeriodShiftEarnings({
        period,
        allShifts: shifts,
        baseHourlyRate: rate,
        weekStartDay,
        ...cycle.settings,
      });
      earnings.set(period.periodKey, pay);
      const following = cycle.periods[i + 1] ?? next.periods[0];
      if (!following) throw new Error('Missing following payday');
      return {
        period,
        earnings: pay,
        entries,
        payFrequency: cycle.settings.payFrequency,
        override: cycle.overrides[period.periodKey] ?? {},
        nextPaydayDate: following.paydayDate,
      };
    });
    return { earnings, aggregate: computeMonthAggregateWaterfall(monthKey, inputs, today) };
  }, [monthKey, today, cycle, entries, shifts, weekStartDay, rate, next]);
  const filter =
    cycle.periods.length === 1
      ? 'all'
      : requested === 'all' || cycle.periods.some((p) => p.paycheckIndex === requested)
        ? requested
        : 1;
  const checks =
    filter === 'all'
      ? aggregate.paychecks
      : aggregate.paychecks.filter((c) => c.period.paycheckIndex === filter);
  const periods = checks.map((c) => c.period);
  const active = filter === 'all' ? undefined : checks[0];
  const range = periodBounds(periods);
  const paydays = periods.map((p) => p.paydayDate).sort();
  const payday = paydays.find((date) => date >= today) ?? paydays[paydays.length - 1] ?? range.end;
  const overtime = periods.reduce((n, p) => n + (earnings.get(p.periodKey)?.overtimeHours ?? 0), 0);
  return {
    month,
    monthKey,
    cycle,
    entries,
    checks: aggregate.paychecks,
    filter,
    range,
    payday,
    overtime,
    rate,
    primary,
    shifts,
    weekStartDay,
    setPreview,
    today,
    manual: periods.some((p) => cycle.overrides[p.periodKey]?.manualGrossOverride != null),
    gross: active?.effectiveGross ?? aggregate.totalGross,
    taxes: active?.totalTaxes ?? aggregate.totalTaxes,
    takeHome: active?.takeHomePay ?? aggregate.totalTakeHome,
    unallocated: active?.unallocated ?? aggregate.totalUnallocated,
    daily: active?.safeDailySpend ?? aggregate.safeDailySpend,
    items: checks.flatMap((c) => [...c.taxItems, ...c.allocations]),
    changeMonth: (delta: number) => setMonth((m) => addMonths(m, delta)),
    currentMonth: () => setMonth(getYearMonth(today)),
  };
}
export type FinanceMonthView = ReturnType<typeof useFinanceMonth>;
