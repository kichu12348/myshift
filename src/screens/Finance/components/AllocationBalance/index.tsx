import type { ReactElement } from 'react';
import { View } from 'react-native';
import { Icon, Text } from '@/components';
import { makeStyles } from '@/theme';
import { formatCurrency } from '@/utils';
interface Props {
  before: number;
  amount: number;
  after: number;
}
export function AllocationBalance({ before, amount, after }: Props): ReactElement {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <Icon name="credit-card" tone="success" />
      <View style={styles.text}>
        <Text variant="caption" tone="muted">
          Balance after
        </Text>
        <Text variant="title" weight="semibold" tone={after < 0 ? 'danger' : 'success'} tabularNums>
          {formatCurrency(after)}
        </Text>
      </View>
      <Text variant="caption" tone="muted" tabularNums>
        {formatCurrency(before)} - {formatCurrency(amount)}
      </Text>
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  text: { flex: 1, gap: theme.spacing.xs },
}));
