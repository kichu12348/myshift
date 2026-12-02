import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text, resolveFinanceColor } from '@/components';
import {
  compareLocalDates,
  computeCheckShiftIncome,
  getMonthDateRange,
  type FinanceCheck,
  type ResolvedShift,
  type ShiftTemplate,
  type YearMonth,
} from '@/domain';
import { haptics } from '@/services';
import { makeStyles, useTheme } from '@/theme';
import { formatCurrency, formatMonthDayRange } from '@/utils';

export interface CheckLegendSectionProps {
  readonly visibleMonth: YearMonth;
  readonly checks: readonly FinanceCheck[];
  readonly activeCheckId: string | null;
  readonly resolvedShifts: readonly ResolvedShift[];
  readonly templatesById: ReadonlyMap<string, ShiftTemplate>;
  readonly onNewCheck: () => void;
  readonly onSelectCheck: (check: FinanceCheck) => void;
  readonly onEditCheck: (check: FinanceCheck) => void;
}

/**
 * Checks legend below the calendar grid showing overlapping checks in the visible month
 * with queried shift totals and padding-sized + New Check CTA.
 */
export function CheckLegendSection({
  visibleMonth,
  checks,
  activeCheckId,
  resolvedShifts,
  templatesById,
  onNewCheck,
  onSelectCheck,
  onEditCheck,
}: CheckLegendSectionProps): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();
  const { from, to } = getMonthDateRange(visibleMonth);

  const monthChecks = checks.filter(
    (check) =>
      compareLocalDates(check.startDate, to) <= 0 && compareLocalDates(check.endDate, from) >= 0,
  );

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text variant="bodySmall" weight="semibold" tone="muted">
          Checks in this month
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add new check"
          onPress={() => {
            haptics.selection();
            onNewCheck();
          }}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.newPill, pressed && styles.pressed]}
        >
          <Icon name="plus" size={16} tone="accent" />
          <Text variant="bodySmall" weight="semibold" tone="accent">
            New Check
          </Text>
        </Pressable>
      </View>

      {monthChecks.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text variant="bodySmall" tone="muted">
            No checks scheduled in this month.
          </Text>
        </View>
      ) : (
        <View style={styles.listCard}>
          {monthChecks.map((check, index) => {
            const income = computeCheckShiftIncome(check, resolvedShifts, templatesById);
            const dotColor = resolveFinanceColor(check.color, theme);
            const isSelected = check.id === activeCheckId;

            return (
              <View key={check.id}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={[styles.row, isSelected && styles.rowSelected]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Select ${check.name}`}
                    onPress={() => {
                      haptics.selection();
                      onSelectCheck(check);
                    }}
                    style={styles.rowMain}
                  >
                    <View style={[styles.dot, { backgroundColor: dotColor }]} />
                    <View style={styles.rowText}>
                      <Text variant="body" weight="semibold" numberOfLines={1}>
                        {check.name}
                      </Text>
                      <Text variant="caption" tone="muted" tabularNums>
                        {formatMonthDayRange(check.startDate, check.endDate)}
                      </Text>
                    </View>
                    <Text variant="bodySmall" weight="semibold" tabularNums>
                      {formatCurrency(income.effectiveIncome)}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${check.name}`}
                    onPress={() => {
                      haptics.selection();
                      onEditCheck(check);
                    }}
                    hitSlop={styles.hitSlop}
                    style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
                  >
                    <Icon name="edit-2" size={18} tone="muted" />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  section: {
    gap: theme.spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  newPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.sizes.pillPaddingVertical,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceRaised,
  },
  emptyCard: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  listCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  divider: {
    height: theme.sizes.hairline,
    backgroundColor: theme.colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  rowSelected: {
    backgroundColor: theme.colors.accentSoft,
  },
  rowMain: {
    flex: theme.sizes.flexUnit,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  dot: {
    width: theme.sizes.templateDot,
    height: theme.sizes.templateDot,
    borderRadius: theme.radius.full,
  },
  rowText: {
    flex: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
  editBtn: {
    padding: theme.sizes.iconButtonPadding,
    borderRadius: theme.radius.full,
  },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
}));
