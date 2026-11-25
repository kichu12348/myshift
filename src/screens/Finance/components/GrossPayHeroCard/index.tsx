import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text } from '@/components';
import { daysBetween, isLocalDate, parseLocalDate } from '@/domain';
import { MONTH_NAMES } from '@/constants';
import { useToday } from '@/hooks';
import { makeStyles } from '@/theme';
import { formatCurrency, formatMonthDayRange } from '@/utils';

export interface GrossPayHeroCardProps {
  dailyAllowance: number;
  paydayDayOfMonth?: number;
  effectiveStartDate: string;
  effectiveEndDate: string;
  paydayDate?: string;
  onOpenCutoffModal: () => void;
}
export function GrossPayHeroCard({
  dailyAllowance,
  effectiveStartDate,
  effectiveEndDate,
  paydayDate = effectiveEndDate,
  onOpenCutoffModal,
}: GrossPayHeroCardProps): ReactElement {
  const styles = useStyles(),
    today = useToday();
  const formattedSafeDailySpend = formatCurrency(dailyAllowance);
  const payday = isLocalDate(paydayDate) ? paydayDate : today;
  const parsed = parseLocalDate(payday);
  const formattedPaydayShort = (MONTH_NAMES[parsed.month - 1] ?? '').slice(0, 3) + ' ' + parsed.day;
  const daysToPayday = Math.max(0, daysBetween(today, payday));
  const start = isLocalDate(effectiveStartDate) ? effectiveStartDate : today;
  const end = isLocalDate(effectiveEndDate) ? effectiveEndDate : today;
  const activeDateRange = formatMonthDayRange(start, end);
  const progress = Math.max(
    0,
    Math.min(1, daysBetween(start, today) / Math.max(1, daysBetween(start, payday))),
  );
  return (
    <View style={styles.card}>
      {/* 2-Column Interior */}
      <View style={styles.contentRow}>
        {/* Left Column: Safe to spend */}
        <View style={styles.leftColumn}>
          <View style={styles.labelRow}>
            <Icon name="sun" size={16} tone="muted" />
            <Text variant="bodySmall" tone="muted">
              Safe to spend
            </Text>
          </View>
          <View style={styles.valueRow}>
            <Text variant="display" weight="semibold" tabularNums>
              {formattedSafeDailySpend}
            </Text>
            <Text variant="body" tone="muted">
              {' / day'}
            </Text>
          </View>
        </View>

        {/* Vertical Hairline Divider */}
        <View style={styles.divider} />

        {/* Right Column: Days to payday (Pressable -> opens GrossAndCutoffModal) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Change payday cutoff, current Payday: ${formattedPaydayShort}`}
          onPress={onOpenCutoffModal}
          style={({ pressed }) => [styles.rightColumn, pressed && styles.pressed]}
          hitSlop={styles.hitSlop}
        >
          <View style={styles.paydayRow}>
            <Icon name="calendar" size={18} tone="primary" />
            <Text variant="bodySmall" weight="semibold" tabularNums numberOfLines={2}>
              {`${daysToPayday} days\nto payday`}
            </Text>
          </View>
          <Text variant="caption" tone="muted" tabularNums style={styles.paydayCaption}>
            {`Payday: ${formattedPaydayShort}`}
          </Text>
          {activeDateRange.length > 0 ? (
            <Text variant="caption" tone="muted" tabularNums>
              {activeDateRange}
            </Text>
          ) : null}
        </Pressable>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityLabel="Pay period progress"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
      >
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
    </View>
  );
}
export { GrossPayHeroCard as SafeToSpendHeroCard };

const useStyles = makeStyles((theme) => ({
  track: {
    height: theme.sizes.heroProgressBarHeight,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.border,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: theme.colors.primary },
  card: {
    backgroundColor: theme.colors.surfaceRaised,
    borderRadius: theme.radius.lg,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.primary,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  leftColumn: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  divider: {
    width: theme.sizes.heroDividerWidth,
    alignSelf: 'stretch',
    backgroundColor: theme.colors.border,
    marginHorizontal: theme.spacing.md,
  },
  rightColumn: {
    minHeight: theme.sizes.touchTarget,
    flexShrink: 1,
    justifyContent: 'center',
    gap: theme.spacing.xs,
  },
  paydayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  paydayCaption: {
    marginTop: theme.spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  hitSlop: {
    top: theme.spacing.sm,
    bottom: theme.spacing.sm,
    left: theme.spacing.sm,
    right: theme.spacing.sm,
  },
}));
