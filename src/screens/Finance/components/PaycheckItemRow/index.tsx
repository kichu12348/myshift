import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import type { PaycheckSummaryItem } from '@/domain';
import { haptics } from '@/services';
import { makeStyles } from '@/theme';
import { formatCurrency } from '@/utils';

export interface PaycheckItemRowProps {
  readonly summaryItem: PaycheckSummaryItem;
  readonly onTogglePaid: () => void;
  readonly onEdit: () => void;
}

/**
 * Single bill or allocation row with a check-circle paid toggle, running balance subtitle,
 * and tappable detail area to open the bill editor.
 */
export function PaycheckItemRow({
  summaryItem,
  onTogglePaid,
  onEdit,
}: PaycheckItemRowProps): ReactElement {
  const { item, resolvedAmount, balanceAfter } = summaryItem;
  const styles = useStyles();

  const subtitle =
    item.valueMode === 'fixed'
      ? `Fixed \u00b7 ${formatCurrency(balanceAfter)} left`
      : `${item.value}% of check \u00b7 ${formatCurrency(balanceAfter)} left`;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`Mark ${item.name} as paid`}
        accessibilityState={{ checked: item.isPaid }}
        onPress={() => {
          haptics.selection();
          onTogglePaid();
        }}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [styles.checkButton, pressed && styles.pressed]}
      >
        <Icon
          name={item.isPaid ? 'check-circle' : 'circle'}
          size={20}
          tone={item.isPaid ? 'success' : 'muted'}
        />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${item.name}`}
        onPress={onEdit}
        style={({ pressed }) => [styles.detailButton, pressed && styles.pressed]}
      >
        <View style={styles.center}>
          <Text
            variant="body"
            weight="semibold"
            tone={item.isPaid ? 'muted' : 'text'}
            numberOfLines={1}
          >
            {item.name}
          </Text>
          <Text variant="caption" tone="muted" tabularNums numberOfLines={1}>
            {subtitle}
          </Text>
        </View>

        <View style={styles.right}>
          <Text
            variant="body"
            weight="semibold"
            tone={item.isPaid ? 'muted' : 'text'}
            tabularNums
          >
            {formatCurrency(-resolvedAmount)}
          </Text>
          <Icon name="chevron-right" size={16} tone="muted" />
        </View>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailButton: {
    flex: theme.sizes.flexUnit,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    paddingRight: theme.spacing.md,
  },
  center: {
    flex: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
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
