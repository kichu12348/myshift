import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text, resolveFinanceColor } from '@/components';
import { resolveFinanceIcon } from '@/constants';
import type { CheckSummaryItem } from '@/domain';
import { haptics } from '@/services';
import { makeStyles, useTheme } from '@/theme';
import { formatCurrency } from '@/utils';

export interface CheckItemRowProps {
  readonly summaryItem: CheckSummaryItem;
  readonly onTogglePaid: () => void;
  readonly onEdit: () => void;
}

/**
 * Single bill row with tappable paid circle, icon, running left-after balance, and amount.
 */
export function CheckItemRow({
  summaryItem,
  onTogglePaid,
  onEdit,
}: CheckItemRowProps): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();
  const { item, resolvedAmount, balanceAfter } = summaryItem;

  const iconName = resolveFinanceIcon(item.icon);
  const iconColor = resolveFinanceColor(item.color, theme);
  const modeLabel = item.valueMode === 'percentage' ? `${item.value}%` : 'Fixed';
  const subtitle = `${modeLabel} \u00b7 ${formatCurrency(balanceAfter)} left`;

  return (
    <View style={[styles.row, item.isPaid && styles.rowPaid]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.isPaid }}
        accessibilityLabel={`Mark ${item.name} as paid`}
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
        onPress={() => {
          haptics.selection();
          onEdit();
        }}
        style={({ pressed }) => [styles.bodyButton, pressed && styles.pressed]}
      >
        <Icon name={iconName} size={20} color={iconColor} />
        <View style={styles.textGroup}>
          <Text variant="body" weight="semibold" numberOfLines={1} ellipsizeMode="tail">
            {item.name}
          </Text>
          <Text
            variant="caption"
            tone={balanceAfter < 0 ? 'danger' : 'muted'}
            tabularNums
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        </View>
        <Text variant="body" weight="semibold" tone={item.isPaid ? 'muted' : 'text'} tabularNums>
          {`-${formatCurrency(resolvedAmount)}`}
        </Text>
        <Icon name="chevron-right" size={16} tone="muted" />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  rowPaid: {
    opacity: 0.72,
  },
  checkButton: {
    padding: theme.spacing.xs,
  },
  bodyButton: {
    flex: theme.sizes.flexUnit,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  textGroup: {
    flex: theme.sizes.flexUnit,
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
