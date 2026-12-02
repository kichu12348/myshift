import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components';
import { formatPaycheckSlotLabel } from '@/constants';
import type { PaycheckSlot } from '@/domain';
import { haptics } from '@/services';
import { makeStyles } from '@/theme';

export interface SlotTabBarProps {
  readonly selectedSlot: PaycheckSlot;
  readonly onSelectSlot: (slot: PaycheckSlot) => void;
}

const TAB_SLOTS: readonly PaycheckSlot[] = ['A', 'B', 'C'];

/**
 * Clean 3-tab selector for Check A | Check B | 3rd Check sized with padding.
 */
export function SlotTabBar({ selectedSlot, onSelectSlot }: SlotTabBarProps): ReactElement {
  const styles = useStyles();

  return (
    <View style={styles.tabRow} accessibilityRole="tablist" accessibilityLabel="Paycheck slot">
      {TAB_SLOTS.map((slot) => {
        const isSelected = selectedSlot === slot;
        const label = formatPaycheckSlotLabel(slot);
        return (
          <Pressable
            key={slot}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: isSelected }}
            onPress={() => {
              haptics.selection();
              onSelectSlot(slot);
            }}
            hitSlop={styles.hitSlop}
            style={[styles.tabPill, isSelected && styles.tabPillSelected]}
          >
            <Text variant="bodySmall" weight="semibold" tone={isSelected ? 'onAccent' : 'muted'}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  tabRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  tabPill: {
    flex: theme.sizes.flexUnit,
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  tabPillSelected: {
    backgroundColor: theme.colors.accent,
  },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
}));
