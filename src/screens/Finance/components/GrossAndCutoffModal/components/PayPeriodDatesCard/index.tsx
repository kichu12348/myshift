import type { ReactElement } from 'react';
import { View } from 'react-native';
import { Text, TextButton } from '@/components';
import {
  generatePayPeriodsForMonth,
  type PayFrequency,
  type PayPeriodOverride,
  type PayPeriodWindow,
} from '@/domain';
import { makeStyles } from '@/theme';
import { PayPeriodDateRow } from './components/PayPeriodDateRow';
interface Props {
  period: PayPeriodWindow;
  frequency: PayFrequency;
  anchor: string;
  onAnchor: (d: string) => void;
  onChange: (p: PayPeriodOverride) => void;
  custom: boolean;
}
export function PayPeriodDatesCard({
  period,
  frequency,
  anchor,
  onAnchor,
  onChange,
  custom,
}: Props): ReactElement {
  const styles = useStyles();
  const preset = (cutoff: number): void => {
    const [p] = generatePayPeriodsForMonth(period.monthKey, 'monthly', '', cutoff);
    if (p) onChange({ startDate: p.startDate, endDate: p.endDate, paydayDate: p.paydayDate });
  };
  return (
    <View style={styles.section}>
      <Text variant="bodySmall" weight="semibold">
        PAY PERIOD DATES
      </Text>
      {frequency === 'monthly' && (
        <View style={styles.presets}>
          {[
            { day: 31, label: 'Full Month', name: 'Full calendar month preset' },
            { day: 25, label: '25th to 25th', name: '25th to 25th preset' },
            { day: 20, label: '20th to 20th', name: '20th to 20th preset' },
          ].map((p) => (
            <View key={p.day} style={styles.pill}>
              <TextButton
                label={p.label}
                tone="muted"
                accessibilityLabel={p.name}
                onPress={() => preset(p.day)}
              />
            </View>
          ))}
        </View>
      )}
      <View style={styles.card}>
        {frequency === 'biweekly' && (
          <>
            <PayPeriodDateRow label="Anchor Payday" date={anchor} onChange={onAnchor} />
            <Text variant="caption" tone="muted" style={styles.caption}>
              14-day cycles step automatically from this payday
            </Text>
          </>
        )}
        <PayPeriodDateRow
          label="Start Date"
          date={period.startDate}
          onChange={(d) =>
            onChange({ startDate: d, ...(d > period.endDate ? { endDate: d } : {}) })
          }
        />
        <View style={styles.divider} />
        <PayPeriodDateRow
          label="End Date"
          date={period.endDate}
          onChange={(d) =>
            onChange({ endDate: d, ...(d < period.startDate ? { startDate: d } : {}) })
          }
        />
        <View style={styles.divider} />
        <PayPeriodDateRow
          label="Payday Date"
          date={period.paydayDate}
          onChange={(d) => onChange({ paydayDate: d })}
        />
      </View>
      {custom && (
        <TextButton
          label="Reset dates"
          onPress={() => onChange({ startDate: null, endDate: null, paydayDate: null })}
        />
      )}
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  section: { gap: theme.spacing.xs },
  presets: { flexDirection: 'row', gap: theme.spacing.xs },
  pill: {
    flex: 1,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  divider: {
    height: theme.sizes.hairline,
    marginHorizontal: theme.spacing.md,
    backgroundColor: theme.colors.border,
  },
  caption: { paddingHorizontal: theme.spacing.md, paddingBottom: theme.spacing.sm },
}));
