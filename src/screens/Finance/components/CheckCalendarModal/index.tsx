import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { FinanceModal, Icon, Text } from '@/components';
import { MONTH_NAMES } from '@/constants';
import type {
  FinanceCheck,
  FinanceCheckTemplate,
  LocalDate,
  ResolvedShift,
  ShiftTemplate,
  WeekStart,
} from '@/domain';
import { makeStyles } from '@/theme';
import { useCheckCalendarDraft, type CalendarModalMode } from '../../hooks/useCheckCalendarDraft';
import { CheckFormSection } from '../CheckFormSection';
import { CheckLegendSection } from '../CheckLegendSection';
import { CheckSnakeCalendarGrid } from '../CheckSnakeCalendarGrid';

export type CalendarModalInitialMode = CalendarModalMode;

export interface CheckCalendarModalProps {
  readonly visible: boolean;
  readonly initialMode: CalendarModalInitialMode;
  readonly today: LocalDate;
  readonly weekStart: WeekStart;
  readonly checks: readonly FinanceCheck[];
  readonly checkTemplates: readonly FinanceCheckTemplate[];
  readonly activeCheck: FinanceCheck | null;
  readonly resolvedShifts: readonly ResolvedShift[];
  readonly templatesById: ReadonlyMap<string, ShiftTemplate>;
  readonly onSelectCheckId: (checkId: string) => void;
  readonly onClose: () => void;
}

/**
 * Full-screen 3-zone multi-check snake-bar calendar modal with forward-lock creation,
 * non-overlap validation, horizontal template chips, and pinned Save Check CTA.
 */
export function CheckCalendarModal(props: CheckCalendarModalProps): ReactElement {
  const {
    visible,
    today,
    weekStart,
    checks,
    checkTemplates,
    activeCheck,
    resolvedShifts,
    templatesById,
    onSelectCheckId,
    onClose,
  } = props;
  const styles = useStyles();
  const draft = useCheckCalendarDraft(props);
  const monthLabel = `${MONTH_NAMES[draft.visibleMonth.month - 1] ?? ''} ${draft.visibleMonth.year}`;
  const title =
    draft.mode === 'create' ? 'New Check' : draft.mode === 'edit' ? 'Edit Check' : 'Checks & Dates';
  const selectionMode = draft.mode === 'browse' ? null : draft.mode;
  const canSave = draft.draftName.trim().length > 0 && !draft.busy;

  return (
    <FinanceModal
      visible={visible}
      title={title}
      closeLabel="Close calendar"
      accessibilityLabel="Checks calendar"
      saveLabel="Save Check"
      saveDisabled={!canSave}
      onSave={draft.mode === 'browse' ? undefined : draft.handleSave}
      error={draft.mode === 'browse' ? null : draft.error}
      onClose={onClose}
    >
      <View style={styles.monthBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => draft.stepMonth(-1)}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.monthNavBtn, pressed && styles.pressed]}
        >
          <Icon name="chevron-left" size={24} tone="text" />
        </Pressable>
        <Text variant="body" weight="semibold">
          {monthLabel}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => draft.stepMonth(1)}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.monthNavBtn, pressed && styles.pressed]}
        >
          <Icon name="chevron-right" size={24} tone="text" />
        </Pressable>
      </View>

      <CheckSnakeCalendarGrid
        visibleMonth={draft.visibleMonth}
        weekStart={weekStart}
        today={today}
        checks={checks}
        activeCheckId={activeCheck?.id ?? null}
        editingCheckId={draft.editingCheck?.id ?? null}
        selectionMode={selectionMode}
        draftStart={draft.draftStart}
        draftEnd={draft.draftEnd}
        draftColor={draft.draftColor}
        onPressDay={draft.handlePressDay}
      />

      {draft.overlapNotice !== null ? (
        <View style={styles.noticeBox}>
          <Icon name="alert-circle" size={16} tone="danger" />
          <Text variant="caption" tone="danger" style={styles.noticeText}>
            {draft.overlapNotice}
          </Text>
        </View>
      ) : null}

      {draft.mode === 'browse' ? (
        <CheckLegendSection
          visibleMonth={draft.visibleMonth}
          checks={checks}
          activeCheckId={activeCheck?.id ?? null}
          resolvedShifts={resolvedShifts}
          templatesById={templatesById}
          onNewCheck={draft.startCreate}
          onSelectCheck={(check) => {
            onSelectCheckId(check.id);
          }}
          onEditCheck={draft.startEdit}
        />
      ) : (
        <CheckFormSection
          isEditing={draft.mode === 'edit'}
          name={draft.draftName}
          onChangeName={draft.setDraftName}
          color={draft.draftColor}
          onChangeColor={draft.setDraftColor}
          templateId={draft.draftTemplateId}
          checkTemplates={checkTemplates}
          onSelectTemplate={draft.handleSelectTemplate}
          startDate={draft.draftStart}
          endDate={draft.draftEnd}
          selectionStep={draft.selectionStep}
          busy={draft.busy}
          confirmDelete={draft.confirmDelete}
          onChangeStart={draft.beginChangeStart}
          onFocusRange={draft.focusRangeMonth}
          onDelete={draft.handleDelete}
          onCancel={draft.cancelForm}
        />
      )}
    </FinanceModal>
  );
}

const useStyles = makeStyles((theme) => ({
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  monthNavBtn: {
    padding: theme.sizes.iconButtonPadding,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.dangerSoft,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.danger,
  },
  noticeText: { flex: theme.sizes.flexUnit },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
  pressed: { opacity: 0.7 },
}));
