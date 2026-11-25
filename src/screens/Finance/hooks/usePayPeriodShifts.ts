import { useEffect, useMemo } from 'react';
import { resolveRange, type LocalDate, type ResolvedShift } from '@/domain';
import {
  useShiftStore,
  useRotationStore,
  useTemplateStore,
  selectTemplates,
  selectShifts,
  selectExceptions,
  selectRotations,
} from '@/store';

export function usePayPeriodShifts(start: LocalDate, end: LocalDate): readonly ResolvedShift[] {
  const shifts = useShiftStore(selectShifts),
    templates = useTemplateStore(selectTemplates);
  const rotations = useRotationStore(selectRotations),
    exceptions = useRotationStore(selectExceptions);
  useEffect(() => {
    void useShiftStore.getState().loadRange(start, end);
    void useRotationStore.getState().loadExceptions(start, end);
  }, [start, end]);
  return useMemo(() => {
    const templatesById = new Map(templates.map((t) => [t.id, t]));
    const days = resolveRange(start, end, {
      templatesById,
      manualShifts: shifts,
      rotations,
      exceptions,
    });
    return Array.from(days.values()).flatMap((day) => day.shifts);
  }, [start, end, shifts, templates, rotations, exceptions]);
}
