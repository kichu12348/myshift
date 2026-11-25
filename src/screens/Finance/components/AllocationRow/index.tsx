import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { Text } from '@/components/Text';
import { isShiftIconName } from '@/constants/shiftIcons';
import type { MonthlyFinanceEntry, WaterfallItem, PaycheckIndex } from '@/domain';
import { haptics } from '@/services';
import { makeStyles, resolveShiftColor, SHIFT_PILL_FILL_ALPHA, useTheme } from '@/theme';
import { formatCurrency } from '../../types';

function resolveItemIcon(iconName: string): IconName {
  if (isShiftIconName(iconName)) {
    return iconName;
  }
  if (
    iconName === 'percent' ||
    iconName === 'home' ||
    iconName === 'tag' ||
    iconName === 'zap' ||
    iconName === 'credit-card' ||
    iconName === 'shopping-bag' ||
    iconName === 'gift' ||
    iconName === 'send' ||
    iconName === 'heart' ||
    iconName === 'shield' ||
    iconName === 'briefcase' ||
    iconName === 'wifi' ||
    iconName === 'more-horizontal' ||
    iconName === 'coffee' ||
    iconName === 'truck' ||
    iconName === 'layers'
  ) {
    return iconName;
  }
  return 'credit-card';
}

interface Props {
  step: WaterfallItem & { paycheckIndex?: PaycheckIndex };
  showSlots: boolean;
  onTogglePaid?: ((id: string) => void) | undefined;
  onPressItem?: ((e: MonthlyFinanceEntry, index?: PaycheckIndex) => void) | undefined;
}
export function AllocationRow({ step, showSlots, onTogglePaid, onPressItem }: Props): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();
  const { entry } = step;
  const iconName = resolveItemIcon(entry.icon);
  const formattedAmount = formatCurrency(step.computedAmount);
  const formattedBalanceAfter = formatCurrency(step.balanceAfter);
  const resolvedColor = resolveShiftColor(entry.color, theme.mode);

  const isRemittance = entry.category === 'remittance';
  const checkboxLabel = isRemittance
    ? entry.isPaid
      ? 'Sent'
      : 'Mark Sent'
    : entry.isPaid
      ? 'Paid'
      : 'Mark Paid';

  return (
    <View>
      <View style={styles.itemRow}>
        {/* Left: Standalone Icon (tappable to mark paid) */}
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: entry.isPaid }}
          accessibilityLabel={checkboxLabel}
          disabled={onTogglePaid === undefined}
          onPress={() => {
            haptics.selection();
            onTogglePaid?.(entry.id);
          }}
          style={({ pressed }) => [
            styles.iconPressable,
            {
              backgroundColor: `${resolvedColor}${SHIFT_PILL_FILL_ALPHA}`,
            },
            pressed && styles.pressed,
          ]}
          hitSlop={styles.hitSlop}
        >
          <Icon name={iconName} size={20} color={resolvedColor} />
        </Pressable>

        {/* Center & Right: Tappable to edit entry */}
        <Pressable
          style={styles.contentPressable}
          disabled={onPressItem === undefined}
          accessibilityRole={onPressItem !== undefined ? 'button' : undefined}
          accessibilityLabel={`${entry.name}, minus ${formattedAmount}`}
          onPress={() => {
            if (step.paycheckIndex !== undefined) {
              onPressItem?.(entry, step.paycheckIndex);
            } else {
              onPressItem?.(entry);
            }
          }}
        >
          <View style={styles.centerStack}>
            <Text variant="body" weight="semibold" numberOfLines={1}>
              {entry.name}
            </Text>
            <Text variant="caption" tone="muted" tabularNums numberOfLines={1}>
              {showSlots
                ? (entry.paycheckSlot === 0 ? 'Every' : 'P' + entry.paycheckSlot) +
                  ' · ' +
                  (entry.valueMode === 'percentage' ? entry.value + '%' : 'Fixed')
                : entry.valueMode === 'percentage'
                  ? `${entry.value}% of gross`
                  : `Fixed · ${formattedBalanceAfter} left`}
            </Text>
          </View>

          <View style={styles.rightGroup}>
            <Text variant="body" weight="semibold" tabularNums>
              {`-${formattedAmount}`}
            </Text>
            <Icon name="chevron-right" size={16} tone="muted" />
          </View>
        </Pressable>
      </View>
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.md,
    minHeight: theme.sizes.touchTarget,
  },
  iconPressable: {
    justifyContent: 'center',
    alignItems: 'center',
    width: theme.sizes.touchTarget,
    height: theme.sizes.touchTarget,
    borderRadius: theme.radius.md,
  },
  contentPressable: {
    minHeight: theme.sizes.touchTarget,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  centerStack: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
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
