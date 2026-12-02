import type { ReactElement } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';
import { Text, resolveFinanceColor } from '@/components';
import { WEEKDAY_SHORT_NAMES } from '@/constants';
import {
  compareLocalDates,
  getCalendarDayCheckMeta,
  getMonthGrid,
  getWeekdayOrder,
  isDateSelectableForCheck,
  parseLocalDate,
  type CalendarDayCheckMeta,
  type CheckSelectionMode,
  type FinanceCheck,
  type LocalDate,
  type WeekStart,
  type YearMonth,
} from '@/domain';
import { makeStyles, useTheme, type Theme } from '@/theme';
import { formatLongDate } from '@/utils';

export interface CheckSnakeCalendarGridProps {
  readonly visibleMonth: YearMonth;
  readonly weekStart: WeekStart;
  readonly today: LocalDate;
  readonly checks: readonly FinanceCheck[];
  readonly activeCheckId?: string | null | undefined;
  readonly editingCheckId: string | null;
  readonly selectionMode: CheckSelectionMode | null;
  readonly draftStart: LocalDate | null;
  readonly draftEnd: LocalDate | null;
  readonly draftColor: string;
  readonly onPressDay: (date: LocalDate) => void;
}

function buildSnakeSegmentStyle(
  meta: CalendarDayCheckMeta,
  resolvedColor: string,
  isHighlighted: boolean,
  theme: Theme,
): ViewStyle {
  const { position } = meta;
  const bw = isHighlighted ? theme.sizes.size1 : 0;
  const hasLeftCap = position === 'single' || position === 'start';
  const hasRightCap = position === 'single' || position === 'end';
  const leftRadius = hasLeftCap ? theme.radius.sm : 0;
  const rightRadius = hasRightCap ? theme.radius.sm : 0;

  return {
    backgroundColor: isHighlighted ? `${resolvedColor}59` : `${resolvedColor}24`,
    borderColor: isHighlighted ? resolvedColor : 'transparent',
    borderTopWidth: bw,
    borderBottomWidth: bw,
    borderLeftWidth: hasLeftCap ? bw : 0,
    borderRightWidth: hasRightCap ? bw : 0,
    borderTopLeftRadius: leftRadius,
    borderBottomLeftRadius: leftRadius,
    borderTopRightRadius: rightRadius,
    borderBottomRightRadius: rightRadius,
    marginLeft: hasLeftCap ? theme.spacing.xs : 0,
    marginRight: hasRightCap ? theme.spacing.xs : 0,
  };
}

function makeDraftCheck(
  start: LocalDate | null,
  end: LocalDate | null,
  color: string,
): FinanceCheck | null {
  if (start === null) return null;
  const resolvedEnd = end !== null && compareLocalDates(end, start) >= 0 ? end : start;
  return {
    id: '__draft__',
    name: 'Selected range',
    startDate: start,
    endDate: resolvedEnd,
    color,
    templateId: null,
    manualAmountOverride: null,
    sortOrder: 0,
  };
}

/**
 * 6x7 month calendar grid rendering continuous seamless snake-bar ribbons for saved checks,
 * forward-locked/disabled dates, and live draft range selection.
 */
export function CheckSnakeCalendarGrid(props: CheckSnakeCalendarGridProps): ReactElement {
  const {
    visibleMonth,
    weekStart,
    today,
    checks,
    activeCheckId = null,
    editingCheckId,
    selectionMode,
    draftStart,
    draftEnd,
    draftColor,
    onPressDay,
  } = props;
  const { theme } = useTheme();
  const styles = useStyles();
  const weekdayOrder = getWeekdayOrder(weekStart);
  const weeks = getMonthGrid(visibleMonth, weekStart);
  const visibleChecks =
    editingCheckId !== null ? checks.filter((c) => c.id !== editingCheckId) : checks;
  const draftCheck =
    selectionMode !== null ? makeDraftCheck(draftStart, draftEnd, draftColor) : null;

  return (
    <View style={styles.grid}>
      <View style={styles.weekdayRow}>
        {weekdayOrder.map((dow) => (
          <View key={dow} style={styles.weekdayCell}>
            <Text variant="caption" weight="semibold" tone="muted">
              {WEEKDAY_SHORT_NAMES[dow] ?? ''}
            </Text>
          </View>
        ))}
      </View>

      {weeks.map((week, rowIdx) => (
        <View key={rowIdx} style={styles.weekRow}>
          {week.map((day, colIndex) => {
            const { day: dayNum } = parseLocalDate(day.date);
            const existingMeta = getCalendarDayCheckMeta(day.date, visibleChecks, { colIndex });
            const draftMeta =
              draftCheck !== null
                ? getCalendarDayCheckMeta(day.date, [draftCheck], { colIndex })
                : null;
            const activeMeta = draftMeta ?? existingMeta;
            const isDraft = draftMeta !== null;
            const isSelectedCheck =
              !isDraft &&
              selectionMode === null &&
              activeCheckId !== null &&
              existingMeta?.check.id === activeCheckId;
            const isHighlighted = isDraft || isSelectedCheck;
            const isLocked =
              selectionMode !== null &&
              !isDateSelectableForCheck(
                day.date,
                checks,
                selectionMode,
                editingCheckId ?? undefined,
              );
            const resolvedColor =
              activeMeta !== null ? resolveFinanceColor(activeMeta.check.color, theme) : null;
            const isToday = day.date === today;
            const label =
              existingMeta !== null
                ? `${formatLongDate(day.date)}, ${existingMeta.check.name}`
                : formatLongDate(day.date);
            const textTone = isLocked
              ? 'muted'
              : activeMeta !== null
                ? 'text'
                : !day.inMonth
                  ? 'muted'
                  : isToday
                    ? 'accent'
                    : 'text';

            return (
              <Pressable
                key={day.date}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ disabled: isLocked, selected: isHighlighted }}
                disabled={isLocked}
                onPress={() => onPressDay(day.date)}
                style={[styles.cell, isLocked && styles.cellDisabled]}
              >
                <View
                  style={[
                    styles.snakeTrack,
                    activeMeta !== null &&
                      resolvedColor !== null &&
                      buildSnakeSegmentStyle(activeMeta, resolvedColor, isHighlighted, theme),
                  ]}
                >
                  <View style={isToday && activeMeta === null ? styles.todayRing : undefined}>
                    <Text
                      variant="bodySmall"
                      weight={isToday || isHighlighted ? 'semibold' : 'regular'}
                      tone={textTone}
                      tabularNums
                    >
                      {String(dayNum)}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  grid: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.sm,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    paddingBottom: theme.spacing.xs,
    overflow: 'hidden',
  },
  weekdayRow: {
    flexDirection: 'row',
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: theme.sizes.hairline,
    borderBottomColor: theme.colors.border,
  },
  weekdayCell: { flex: theme.sizes.flexUnit, alignItems: 'center' },
  weekRow: { flexDirection: 'row' },
  cell: {
    flex: theme.sizes.flexUnit,
    minHeight: theme.sizes.calendarModalCellSize,
    justifyContent: 'center',
  },
  cellDisabled: { opacity: 0.45 },
  snakeTrack: {
    height: theme.sizes.snakeBarHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayRing: {
    width: theme.sizes.dayMarker,
    height: theme.sizes.dayMarker,
    borderRadius: theme.radius.sm,
    borderWidth: theme.sizes.size1,
    borderColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
