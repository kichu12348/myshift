import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_FINANCE_COLOR } from '@/constants';
import {
  addMonths,
  clampEndDateToNextCheck,
  compareLocalDates,
  findOverlappingCheck,
  getMonthStartDate,
  getYearMonth,
  isDateSelectableForCheck,
  suggestNextCheckRange,
  suggestRangeFromStartDate,
  type FinanceCheck,
  type FinanceCheckTemplate,
  type LocalDate,
  type YearMonth,
} from '@/domain';
import { useFinanceAction } from '@/hooks';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';
import { formatMonthDayRange } from '@/utils';

export type CalendarModalMode = 'browse' | 'create' | 'edit';

export interface UseCheckCalendarDraftParams {
  readonly visible: boolean;
  readonly initialMode: CalendarModalMode;
  readonly today: LocalDate;
  readonly checks: readonly FinanceCheck[];
  readonly checkTemplates: readonly FinanceCheckTemplate[];
  readonly activeCheck: FinanceCheck | null;
  readonly onSelectCheckId: (checkId: string) => void;
  readonly onClose: () => void;
}

export interface UseCheckCalendarDraftResult {
  readonly visibleMonth: YearMonth;
  readonly mode: CalendarModalMode;
  readonly editingCheck: FinanceCheck | null;
  readonly draftName: string;
  readonly draftColor: string;
  readonly draftTemplateId: string | null;
  readonly draftStart: LocalDate;
  readonly draftEnd: LocalDate;
  readonly selectionStep: 'start' | 'end';
  readonly overlapNotice: string | null;
  readonly confirmDelete: boolean;
  readonly busy: boolean;
  readonly error: string | null;
  readonly setDraftName: (name: string) => void;
  readonly setDraftColor: (color: string) => void;
  readonly stepMonth: (delta: number) => void;
  readonly focusRangeMonth: () => void;
  readonly startCreate: () => void;
  readonly startEdit: (target: FinanceCheck) => void;
  readonly beginChangeStart: () => void;
  readonly cancelForm: () => void;
  readonly handleSelectTemplate: (template: FinanceCheckTemplate | null) => void;
  readonly handlePressDay: (date: LocalDate) => void;
  readonly handleSave: () => void;
  readonly handleDelete: () => void;
}

interface InitialDraftSnapshot {
  readonly visibleMonth: YearMonth;
  readonly editingCheck: FinanceCheck | null;
  readonly name: string;
  readonly color: string;
  readonly templateId: string | null;
  readonly startDate: LocalDate;
  readonly endDate: LocalDate;
}

function buildInitialDraft(
  initialMode: CalendarModalMode,
  checks: readonly FinanceCheck[],
  today: LocalDate,
  activeCheck: FinanceCheck | null,
): InitialDraftSnapshot {
  const suggested = suggestNextCheckRange(checks, today);
  const isEdit = initialMode === 'edit' && activeCheck !== null;
  const focusDate =
    initialMode === 'create' ? suggested.startDate : (activeCheck?.startDate ?? today);

  return {
    visibleMonth: getYearMonth(focusDate),
    editingCheck: isEdit ? activeCheck : null,
    name: isEdit ? activeCheck.name : '',
    color: isEdit ? activeCheck.color : DEFAULT_FINANCE_COLOR,
    templateId: isEdit ? activeCheck.templateId : null,
    startDate: isEdit ? activeCheck.startDate : suggested.startDate,
    endDate: isEdit ? activeCheck.endDate : suggested.endDate,
  };
}

function resolveEndDate(start: LocalDate, end: LocalDate | null): LocalDate {
  return end === null || compareLocalDates(end, start) < 0 ? start : end;
}

/**
 * Encapsulates multi-check snake-bar date range selection, forward-lock validation,
 * auto-chaining suggestions, and save/delete mutations for CheckCalendarModal.
 */
export function useCheckCalendarDraft({
  visible,
  initialMode,
  today,
  checks,
  checkTemplates,
  activeCheck,
  onSelectCheckId,
  onClose,
}: UseCheckCalendarDraftParams): UseCheckCalendarDraftResult {
  const action = useFinanceAction();
  const [initial] = useState<InitialDraftSnapshot>(() =>
    buildInitialDraft(initialMode, checks, today, activeCheck),
  );

  const [visibleMonth, setVisibleMonth] = useState<YearMonth>(initial.visibleMonth);
  const [mode, setMode] = useState<CalendarModalMode>(initialMode);
  const [editingCheck, setEditingCheck] = useState<FinanceCheck | null>(initial.editingCheck);
  const [draftName, setDraftName] = useState(initial.name);
  const [draftColor, setDraftColor] = useState(initial.color);
  const [draftTemplateId, setDraftTemplateId] = useState<string | null>(initial.templateId);
  const [draftStart, setDraftStart] = useState<LocalDate>(initial.startDate);
  const [draftEnd, setDraftEnd] = useState<LocalDate | null>(initial.endDate);
  const [selectionStep, setSelectionStep] = useState<'start' | 'end'>('end');
  const [overlapNotice, setOverlapNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const prevVisibleRef = useRef(visible);
  useEffect(() => {
    const wasVisible = prevVisibleRef.current;
    prevVisibleRef.current = visible;
    if (visible && !wasVisible) {
      const next = buildInitialDraft(initialMode, checks, today, activeCheck);
      setVisibleMonth(next.visibleMonth);
      setMode(initialMode);
      setEditingCheck(next.editingCheck);
      setDraftName(next.name);
      setDraftColor(next.color);
      setDraftTemplateId(next.templateId);
      setDraftStart(next.startDate);
      setDraftEnd(next.endDate);
      setSelectionStep('end');
      setOverlapNotice(null);
      setConfirmDelete(false);
      action.clearError();
    }
  }, [visible, initialMode, today, checks, activeCheck, action]);

  const stepMonth = useCallback((delta: number): void => {
    setVisibleMonth((curr) => addMonths(curr, delta));
  }, []);

  const focusRangeMonth = useCallback((): void => {
    haptics.selection();
    setVisibleMonth(getYearMonth(draftStart));
  }, [draftStart]);

  const startCreate = useCallback((): void => {
    const suggested = suggestNextCheckRange(checks, getMonthStartDate(visibleMonth));
    setMode('create');
    setEditingCheck(null);
    setDraftName('');
    setDraftColor(DEFAULT_FINANCE_COLOR);
    setDraftTemplateId(null);
    setDraftStart(suggested.startDate);
    setDraftEnd(suggested.endDate);
    setVisibleMonth(getYearMonth(suggested.startDate));
    setSelectionStep('end');
    setOverlapNotice(null);
    setConfirmDelete(false);
    action.clearError();
  }, [checks, visibleMonth, action]);

  const startEdit = useCallback(
    (target: FinanceCheck): void => {
      setMode('edit');
      setEditingCheck(target);
      setDraftName(target.name);
      setDraftColor(target.color);
      setDraftTemplateId(target.templateId);
      setDraftStart(target.startDate);
      setDraftEnd(target.endDate);
      setVisibleMonth(getYearMonth(target.startDate));
      setSelectionStep('end');
      setOverlapNotice(null);
      setConfirmDelete(false);
      action.clearError();
    },
    [action],
  );

  const beginChangeStart = useCallback((): void => {
    haptics.selection();
    setOverlapNotice(null);
    setVisibleMonth(getYearMonth(draftStart));
    setSelectionStep((curr) => (curr === 'start' ? 'end' : 'start'));
  }, [draftStart]);

  const cancelForm = useCallback((): void => {
    setMode('browse');
    setEditingCheck(null);
    setOverlapNotice(null);
    setConfirmDelete(false);
    action.clearError();
  }, [action]);

  const handleSelectTemplate = (template: FinanceCheckTemplate | null): void => {
    haptics.selection();
    const prevTemplate = checkTemplates.find((t) => t.id === draftTemplateId);
    setDraftTemplateId(template?.id ?? null);
    setOverlapNotice(null);
    setSelectionStep('end');

    if (template === null) {
      if (prevTemplate !== undefined && draftName === prevTemplate.name) setDraftName('');
      if (prevTemplate !== undefined && draftColor === prevTemplate.color)
        setDraftColor(DEFAULT_FINANCE_COLOR);
      const range =
        checks.length === 0
          ? suggestNextCheckRange([], getMonthStartDate(visibleMonth), null)
          : suggestRangeFromStartDate(draftStart, checks, null);
      setDraftStart(range.startDate);
      setDraftEnd(range.endDate);
      setVisibleMonth(getYearMonth(range.startDate));
      return;
    }

    setDraftColor(template.color);
    if (draftName.trim().length === 0 || draftName === prevTemplate?.name) {
      setDraftName(template.name);
    }
    const range =
      checks.length === 0
        ? suggestNextCheckRange([], getMonthStartDate(visibleMonth), template)
        : suggestRangeFromStartDate(draftStart, checks, template.defaultDurationDays);
    setDraftStart(range.startDate);
    setDraftEnd(range.endDate);
    setVisibleMonth(getYearMonth(range.startDate));
  };

  const handlePressDay = (date: LocalDate): void => {
    if (mode === 'browse') {
      const owner = findOverlappingCheck(date, date, checks);
      if (owner !== null) {
        haptics.selection();
        onSelectCheckId(owner.id);
      }
      return;
    }

    if (!isDateSelectableForCheck(date, checks, mode, editingCheck?.id)) {
      const conflictOnDay = findOverlappingCheck(date, date, checks, editingCheck?.id);
      haptics.error();
      setOverlapNotice(
        conflictOnDay !== null
          ? `Cannot overlap with ${conflictOnDay.name} (${formatMonthDayRange(conflictOnDay.startDate, conflictOnDay.endDate)})`
          : 'New checks must start after the previous check',
      );
      return;
    }

    haptics.selection();
    if (selectionStep === 'start' || compareLocalDates(date, draftStart) < 0) {
      setOverlapNotice(null);
      setDraftStart(date);
      setDraftEnd(null);
      setSelectionStep('end');
      return;
    }

    const rangeConflict = findOverlappingCheck(draftStart, date, checks, editingCheck?.id);
    if (rangeConflict !== null) {
      haptics.error();
      setOverlapNotice(
        `Cannot overlap with ${rangeConflict.name} (${formatMonthDayRange(rangeConflict.startDate, rangeConflict.endDate)})`,
      );
      const { endDate: clampedEnd } = clampEndDateToNextCheck(
        draftStart,
        date,
        checks,
        editingCheck?.id,
      );
      setDraftEnd(clampedEnd);
      return;
    }

    setOverlapNotice(null);
    setDraftEnd(date);
    setSelectionStep('end');
  };

  const resolvedEnd = resolveEndDate(draftStart, draftEnd);

  const handleSave = (): void => {
    void action.run(async () => {
      if (mode === 'edit' && editingCheck !== null) {
        await useFinanceStore.getState().updateCheck({
          ...editingCheck,
          name: draftName.trim(),
          color: draftColor,
          startDate: draftStart,
          endDate: resolvedEnd,
        });
        onSelectCheckId(editingCheck.id);
      } else {
        const created = await useFinanceStore.getState().createCheck({
          name: draftName.trim(),
          startDate: draftStart,
          endDate: resolvedEnd,
          color: draftColor,
          templateId: draftTemplateId,
          manualAmountOverride: null,
        });
        onSelectCheckId(created.id);
      }
      haptics.success();
    }, onClose);
  };

  const handleDelete = (): void => {
    if (editingCheck === null) return;
    if (!confirmDelete) {
      haptics.warning();
      setConfirmDelete(true);
      return;
    }
    void action.run(async () => {
      await useFinanceStore.getState().deleteCheck(editingCheck.id);
      haptics.selection();
    }, onClose);
  };

  return {
    visibleMonth,
    mode,
    editingCheck,
    draftName,
    draftColor,
    draftTemplateId,
    draftStart,
    draftEnd: resolvedEnd,
    selectionStep,
    overlapNotice,
    confirmDelete,
    busy: action.busy,
    error: action.error,
    setDraftName,
    setDraftColor,
    stepMonth,
    focusRangeMonth,
    startCreate,
    startEdit,
    beginChangeStart,
    cancelForm,
    handleSelectTemplate,
    handlePressDay,
    handleSave,
    handleDelete,
  };
}
