import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { formatPaycheckSlotLabel } from '@/constants';
import type { LocalDate, PaycheckSlot } from '@/domain';
import { haptics } from '@/services';
import { makeStyles } from '@/theme';
import { formatDateWithMonthShort } from '@/utils';

export interface PaycheckNavigatorProps {
  readonly paycheckKey: LocalDate;
  readonly slot: PaycheckSlot;
  readonly isCurrent: boolean;
  readonly onStep: (deltaSteps: number) => void;
  readonly onPressDate: () => void;
  readonly onPressSlot: () => void;
}

/**
 * Single horizontal biweekly paycheck navigator:
 * < | Nov 6, 2026 [Check A] | >
 */
export function PaycheckNavigator({
  paycheckKey,
  slot,
  isCurrent,
  onStep,
  onPressDate,
  onPressSlot,
}: PaycheckNavigatorProps): ReactElement {
  const styles = useStyles();
  const dateLabel = formatDateWithMonthShort(paycheckKey);
  const slotLabel = formatPaycheckSlotLabel(slot);

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous paycheck"
        onPress={() => {
          haptics.selection();
          onStep(-1);
        }}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [styles.arrowButton, pressed && styles.pressed]}
      >
        <Icon name="chevron-left" size={20} tone="text" />
      </Pressable>

      <View style={styles.center}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isCurrent
              ? `Paycheck date ${dateLabel}, tap for payday setup`
              : `Paycheck date ${dateLabel}, tap to jump to current paycheck`
          }
          onPress={() => {
            haptics.selection();
            onPressDate();
          }}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.dateButton, pressed && styles.pressed]}
        >
          <Text variant="title" weight="semibold" tabularNums>
            {dateLabel}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Switch preset, current ${slotLabel}`}
          onPress={() => {
            haptics.selection();
            onPressSlot();
          }}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.slotPill, pressed && styles.pressed]}
        >
          <Text variant="caption" weight="semibold" tone="muted">
            {slotLabel}
          </Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next paycheck"
        onPress={() => {
          haptics.selection();
          onStep(1);
        }}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [styles.arrowButton, pressed && styles.pressed]}
      >
        <Icon name="chevron-right" size={20} tone="text" />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  arrowButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  center: {
    flex: theme.sizes.flexUnit,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
  dateButton: {
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: theme.spacing.xs,
  },
  slotPill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
  pressed: {
    opacity: 0.65,
  },
}));
