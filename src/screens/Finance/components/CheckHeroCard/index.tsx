import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Card, Icon, Text } from '@/components';
import type { CheckShiftIncome, CheckSummary, FinanceCheck } from '@/domain';
import { makeStyles, useTheme } from '@/theme';
import { formatCurrency, formatMonthDayRange } from '@/utils';

export interface CheckHeroCardProps {
  readonly check: FinanceCheck;
  readonly income: CheckShiftIncome;
  readonly summary: CheckSummary;
  readonly onEditIncome: () => void;
}

/**
 * Hero summary card showing Left to spend, daily allowance over the check's day count,
 * tappable queried shift income row (or manual override), and breakdown progress bar.
 */
export function CheckHeroCard({
  check,
  income,
  summary,
  onEditIncome,
}: CheckHeroCardProps): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();

  const balanceTone = summary.remainingBalance >= 0 ? 'success' : 'danger';
  const unpaidColor = `${theme.colors.accent}4D`;
  const rangeLabel = formatMonthDayRange(check.startDate, check.endDate);
  const shiftLabel = `${income.shiftCount} ${income.shiftCount === 1 ? 'shift' : 'shifts'}`;
  const incomeTitle = income.isManualOverride ? 'Income (Manual)' : 'Income (Shifts)';
  const incomeSubtitle = income.isManualOverride
    ? `Manual override \u00b7 ${shiftLabel}`
    : `${shiftLabel} \u00b7 ${rangeLabel}`;

  return (
    <Card style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.leftBlock}>
          <Text variant="bodySmall" tone="muted">
            Left to spend
          </Text>
          <Text variant="display" weight="semibold" tone={balanceTone} tabularNums>
            {formatCurrency(summary.remainingBalance)}
          </Text>
        </View>
        <Text variant="caption" tone="muted" tabularNums>
          {`${formatCurrency(summary.dailyAllowance)} / day \u00b7 ${summary.dayCount} ${summary.dayCount === 1 ? 'day' : 'days'}`}
        </Text>
      </View>

      <View style={styles.divider} />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Edit check income"
        onPress={onEditIncome}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [styles.incomeRow, pressed && styles.pressed]}
      >
        <View style={styles.incomeLeft}>
          <Icon name="trending-up" size={20} tone="muted" />
          <View style={styles.incomeLabels}>
            <Text variant="bodySmall" weight="semibold">
              {incomeTitle}
            </Text>
            <Text variant="caption" tone="muted" tabularNums>
              {incomeSubtitle}
            </Text>
          </View>
        </View>
        <View style={styles.incomeRight}>
          <Text variant="body" weight="semibold" tabularNums>
            {formatCurrency(income.effectiveIncome)}
          </Text>
          <Icon name="edit-2" size={16} tone="muted" />
        </View>
      </Pressable>

      <View style={styles.progressSection}>
        <View style={styles.track} accessibilityLabel="Check breakdown bar">
          <View
            style={[
              styles.segment,
              { width: `${summary.paidPct}%`, backgroundColor: theme.colors.accent },
            ]}
          />
          <View
            style={[
              styles.segment,
              { width: `${summary.unpaidPct}%`, backgroundColor: unpaidColor },
            ]}
          />
          <View
            style={[
              styles.segment,
              { width: `${summary.leftPct}%`, backgroundColor: theme.colors.success },
            ]}
          />
        </View>

        <Text variant="caption" tone="muted" tabularNums>
          {`Paid ${formatCurrency(summary.totalPaid)} \u00b7 Upcoming ${formatCurrency(summary.totalUnpaid)} \u00b7 Left ${formatCurrency(summary.remainingBalance)}`}
        </Text>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((theme) => ({
  card: {
    gap: theme.spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  leftBlock: {
    gap: theme.spacing.xs,
  },
  divider: {
    height: theme.sizes.hairline,
    backgroundColor: theme.colors.border,
  },
  incomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  incomeLeft: {
    flex: theme.sizes.flexUnit,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  incomeLabels: {
    flex: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
  incomeRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  progressSection: {
    gap: theme.spacing.sm,
  },
  track: {
    height: theme.sizes.progressBarHeight,
    borderRadius: theme.radius.full,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceRaised,
  },
  segment: {
    height: theme.sizes.progressBarHeight,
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
