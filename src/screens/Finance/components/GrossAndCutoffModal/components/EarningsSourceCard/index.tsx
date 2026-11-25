import type { ReactElement } from 'react';
import { View } from 'react-native';
import { Text, Icon } from '@/components';
import { FinanceSegments } from '@/components/FinanceSegments';
import { FinanceNumberField } from '@/screens/Finance/components/FinanceNumberField';
import type { PayPeriodEarnings } from '@/domain';
import { makeStyles } from '@/theme';
import { formatCurrency } from '@/utils';
interface Props {
  manual: boolean;
  onMode: (manual: boolean) => void;
  gross: string;
  onGross: (s: string) => void;
  earnings: PayPeriodEarnings;
  rate: string;
  onRate: (s: string) => void;
  threshold: string;
  onThreshold: (s: string) => void;
  multiplier: string;
  onMultiplier: (s: string) => void;
}
const formatHours = (hours: number): string => `${Number(hours.toFixed(2))}h`;

export function EarningsSourceCard(p: Props): ReactElement {
  const styles = useStyles();
  const hoursSummary =
    `${formatHours(p.earnings.regularHours)} reg (${formatCurrency(p.earnings.regularPay)})` +
    ` · ${formatHours(p.earnings.overtimeHours)} OT (${formatCurrency(p.earnings.overtimePay)})`;
  return (
    <View style={styles.group}>
      <FinanceSegments<'auto' | 'manual'>
        label="Earnings Source"
        showLabel
        options={[
          {
            label: 'Auto (Shifts)',
            value: 'auto',
            icon: 'calendar',
            accessibilityLabel: 'Auto from shifts',
          },
          {
            label: 'Manual',
            value: 'manual',
            icon: 'edit-3',
            accessibilityLabel: 'Manual gross pay override',
          },
        ]}
        value={p.manual ? 'manual' : 'auto'}
        onChange={(v) => p.onMode(v === 'manual')}
      />
      {p.manual ? (
        <FinanceNumberField
          label="Gross earnings"
          accessibilityLabel="Gross earnings amount"
          value={p.gross}
          onChange={p.onGross}
        />
      ) : (
        <>
          <View style={styles.card}>
            <View style={styles.total}>
              <Icon name="trending-up" tone="success" />
              <Text variant="caption" tone="muted">
                Estimated Gross
              </Text>
              <Text variant="title" tone="success" weight="semibold" tabularNums>
                {formatCurrency(p.earnings.autoGrossPay)}
              </Text>
            </View>
            <Text variant="caption" tone="muted" tabularNums>
              {hoursSummary}
            </Text>
          </View>
          <FinanceNumberField
            label="Hourly Rate"
            accessibilityLabel="Base hourly rate"
            value={p.rate}
            onChange={p.onRate}
          />
          <View style={styles.fields}>
            <FinanceNumberField
              label="OT Threshold (h)"
              value={p.threshold}
              onChange={p.onThreshold}
            />
            <FinanceNumberField
              label="OT Rate (x)"
              value={p.multiplier}
              onChange={p.onMultiplier}
            />
          </View>
        </>
      )}
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  group: { gap: theme.spacing.md },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  card: {
    borderColor: theme.colors.border,
    borderWidth: theme.sizes.hairline,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  total: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
}));
