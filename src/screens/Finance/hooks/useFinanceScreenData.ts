import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  compareLocalDates,
  computeCheckShiftIncome,
  computeCheckSummary,
  type CheckShiftIncome,
  type CheckSummary,
  type FinanceCheck,
  type FinanceCheckItem,
  type FinanceCheckTemplate,
  type LocalDate,
  type ResolvedShift,
  type ShiftTemplate,
  type WeekStart,
} from '@/domain';
import { useToday } from '@/hooks';
import {
  selectCheckItems,
  selectChecks,
  selectCheckTemplates,
  selectFinanceError,
  selectFinanceResolvedShifts,
  selectFinanceShiftTemplates,
  selectFinanceStatus,
  selectSettings,
  useFinanceStore,
  useSettingsStore,
  type StoreStatus,
} from '@/store';

const EMPTY_CHECK_ITEMS: readonly FinanceCheckItem[] = [];

function pickDefaultCheckIndex(checks: readonly FinanceCheck[], today: LocalDate): number {
  if (checks.length === 0) return -1;
  const containing = checks.findIndex((c) => c.startDate <= today && today <= c.endDate);
  if (containing >= 0) return containing;
  let nearestPast = -1;
  for (let i = 0; i < checks.length; i++) {
    const check = checks[i];
    if (check !== undefined && compareLocalDates(check.startDate, today) <= 0) {
      nearestPast = i;
    }
  }
  return nearestPast >= 0 ? nearestPast : 0;
}

export interface UseFinanceScreenDataResult {
  readonly today: LocalDate;
  readonly weekStart: WeekStart;
  readonly checks: readonly FinanceCheck[];
  readonly checkTemplates: readonly FinanceCheckTemplate[];
  readonly resolvedShifts: readonly ResolvedShift[];
  readonly templatesById: ReadonlyMap<string, ShiftTemplate>;
  readonly activeCheck: FinanceCheck | null;
  readonly activeItems: readonly FinanceCheckItem[];
  readonly shiftIncome: CheckShiftIncome | null;
  readonly summary: CheckSummary | null;
  readonly hasPrevious: boolean;
  readonly hasNext: boolean;
  readonly status: StoreStatus;
  readonly error: string | null;
  readonly selectCheckId: (id: string | null) => void;
  readonly stepCheck: (delta: -1 | 1) => void;
}

/**
 * Loads and derives active check state, shift earnings query, and bill summary for FinanceScreen.
 */
export function useFinanceScreenData(): UseFinanceScreenDataResult {
  const today = useToday();
  const checks = useFinanceStore(selectChecks);
  const checkItems = useFinanceStore(selectCheckItems);
  const checkTemplates = useFinanceStore(selectCheckTemplates);
  const resolvedShifts = useFinanceStore(selectFinanceResolvedShifts);
  const shiftTemplates = useFinanceStore(selectFinanceShiftTemplates);
  const status = useFinanceStore(selectFinanceStatus);
  const error = useFinanceStore(selectFinanceError);
  const appSettings = useSettingsStore(selectSettings);
  const weekStart: WeekStart = appSettings?.weekStart ?? 1;

  const [selectedCheckId, setSelectedCheckId] = useState<string | null>(null);

  const syncOnFocus = useCallback(() => {
    const store = useFinanceStore.getState();
    if (store.status === 'idle') {
      void store.initialize();
    } else {
      void store.refreshShiftData();
    }
  }, []);

  useFocusEffect(syncOnFocus);

  const activeIndex = useMemo(() => {
    if (selectedCheckId !== null) {
      const idx = checks.findIndex((c) => c.id === selectedCheckId);
      if (idx >= 0) return idx;
    }
    return pickDefaultCheckIndex(checks, today);
  }, [checks, selectedCheckId, today]);

  const activeCheck = activeIndex >= 0 ? (checks[activeIndex] ?? null) : null;

  const templatesById = useMemo(() => {
    const map = new Map<string, ShiftTemplate>();
    for (const template of shiftTemplates) {
      map.set(template.id, template);
    }
    return map;
  }, [shiftTemplates]);

  const activeItems = useMemo(
    () =>
      activeCheck !== null
        ? checkItems.filter((item) => item.checkId === activeCheck.id)
        : EMPTY_CHECK_ITEMS,
    [checkItems, activeCheck],
  );

  const shiftIncome = useMemo(
    () =>
      activeCheck !== null
        ? computeCheckShiftIncome(activeCheck, resolvedShifts, templatesById)
        : null,
    [activeCheck, resolvedShifts, templatesById],
  );

  const summary = useMemo(
    () =>
      activeCheck !== null && shiftIncome !== null
        ? computeCheckSummary(shiftIncome.effectiveIncome, activeItems, activeCheck)
        : null,
    [activeCheck, shiftIncome, activeItems],
  );

  const stepCheck = useCallback(
    (delta: -1 | 1): void => {
      const nextCheck = checks[activeIndex + delta];
      if (nextCheck !== undefined) {
        setSelectedCheckId(nextCheck.id);
      }
    },
    [checks, activeIndex],
  );

  return {
    today,
    weekStart,
    checks,
    checkTemplates,
    resolvedShifts,
    templatesById,
    activeCheck,
    activeItems,
    shiftIncome,
    summary,
    hasPrevious: activeIndex > 0,
    hasNext: activeIndex >= 0 && activeIndex < checks.length - 1,
    status,
    error,
    selectCheckId: setSelectedCheckId,
    stepCheck,
  };
}
