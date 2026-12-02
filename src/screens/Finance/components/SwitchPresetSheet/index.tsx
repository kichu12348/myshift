import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Sheet, Text } from '@/components';
import type { LocalDate, PaycheckSlot } from '@/domain';
import { useFinanceAction } from '@/hooks';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';

export interface SwitchPresetSheetProps {
  readonly paycheckKey: LocalDate;
  readonly currentSlot: PaycheckSlot;
  readonly onClose: () => void;
}

const SLOT_ACTIONS: readonly { readonly slot: PaycheckSlot; readonly label: string }[] = [
  { slot: 'A', label: 'Load Check A' },
  { slot: 'B', label: 'Load Check B' },
  { slot: 'C', label: 'Load 3rd Check' },
];

/**
 * Compact sheet allowing the user to switch the current paycheck's preset
 * (Load A / Load B / Load C / Clear) if their bill cycle shifts.
 */
export function SwitchPresetSheet({
  paycheckKey,
  currentSlot,
  onClose,
}: SwitchPresetSheetProps): ReactElement {
  const styles = useStyles();
  const action = useFinanceAction();

  const handleLoadSlot = (slot: PaycheckSlot): void => {
    void action.run(async () => {
      await useFinanceStore.getState().applyPresetSlot(paycheckKey, slot);
      haptics.success();
    }, onClose);
  };

  const handleClear = (): void => {
    void action.run(async () => {
      await useFinanceStore.getState().clearPaycheckItems(paycheckKey);
      haptics.warning();
    }, onClose);
  };

  return (
    <Sheet visible onClose={onClose} showHandle accessibilityLabel="Switch paycheck preset">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text variant="title" weight="semibold">
            Switch Check Plan
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close sheet"
            onPress={onClose}
            hitSlop={styles.hitSlop}
            style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
          >
            <Icon name="x" size={18} tone="muted" />
          </Pressable>
        </View>

        <View style={styles.options}>
          {SLOT_ACTIONS.map((option) => {
            const isDefault = option.slot === currentSlot;
            return (
              <Pressable
                key={option.slot}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                disabled={action.busy}
                onPress={() => handleLoadSlot(option.slot)}
                style={({ pressed }) => [styles.optionRow, pressed && styles.pressed]}
              >
                <Text variant="body" weight="semibold">
                  {option.label}
                </Text>
                {isDefault ? (
                  <Text variant="caption" tone="accent">
                    Default
                  </Text>
                ) : null}
              </Pressable>
            );
          })}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear bills"
            disabled={action.busy}
            onPress={handleClear}
            style={({ pressed }) => [styles.optionRow, styles.clearRow, pressed && styles.pressed]}
          >
            <Text variant="body" weight="semibold" tone="danger">
              Clear
            </Text>
          </Pressable>
        </View>

        {action.error !== null ? (
          <Text variant="bodySmall" tone="danger">
            {action.error}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((theme) => ({
  container: {
    paddingTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  closeButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  options: {
    gap: theme.spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  clearRow: {
    borderColor: theme.colors.dangerSoft,
    backgroundColor: theme.colors.dangerSoft,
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
