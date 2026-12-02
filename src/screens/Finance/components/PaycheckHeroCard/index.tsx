import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Card, Icon, Text } from '@/components';
import type { PaycheckSummary } from '@/domain';
import { makeStyles, useTheme } from '@/theme';
import { formatCurrency } from '@/utils';

export interface PaycheckHeroCardProps {
  readonly amount: number;
  readonly summary: PaycheckSummary;
  readonly onEditAmount: () => void;
}

/**
 * Hero summary card displaying remaining spending balance, daily 14-day allowance,
 * tappable paycheck deposit row, and slim paid/unpaid/left breakdown bar.
 */
export function PaycheckHeroCard({
  amount,
  summary,
  onEditAmount,
}: PaycheckHeroCardProps): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();

  const balanceTone = summary.remainingBalance >= 0 ? 'success' : 'danger';
  const unpaidColor = `${theme.colors.accent}4D`;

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
          {`${formatCurrency(summary.dailyAllowance)} / day \u00b7 14 days`}
        </Text>
      </View>

      <View style={styles.divider} />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Edit paycheck deposit"
        onPress={onEditAmount}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [styles.depositRow, pressed && styles.pressed]}
      >
        <View style={styles.depositLeft}>
          <Icon name="credit-card" size={18} tone="muted" />
          <Text variant="bodySmall">Paycheck Deposit</Text>
        </View>
        <View style={styles.depositRight}>
          <Text variant="body" weight="semibold" tabularNums>
            {formatCurrency(amount)}
          </Text>
          <Icon name="edit-2" size={14} tone="muted" />
        </View>
      </Pressable>

      <View style={styles.progressSection}>
        <View style={styles.track} accessibilityLabel="Paycheck breakdown bar">
          <View
            style={[
              styles.segment,
              { width: `${summary.paidPct}%`, backgroundColor: theme.colors.accent },
            ]}
          />
          <View
            style={[styles.segment, { width: `${summary.unpaidPct}%`, backgroundColor: unpaidColor }]}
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
  depositRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  depositLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  depositRight: {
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
