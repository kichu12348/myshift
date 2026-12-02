import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/Text';
import type { FinanceValueMode } from '@/domain';
import { haptics } from '@/services';
import { makeStyles } from '@/theme';

export interface ValueModeToggleProps {
  readonly value: FinanceValueMode;
  readonly onChange: (mode: FinanceValueMode) => void;
}

const OPTIONS: readonly { readonly value: FinanceValueMode; readonly label: string }[] = [
  { value: 'fixed', label: 'Fixed' },
  { value: 'percentage', label: 'Percent' },
];

/**
 * Compact padding-sized inline toggle between Fixed ($) and Percent (%).
 */
export function ValueModeToggle({ value, onChange }: ValueModeToggleProps): ReactElement {
  const styles = useStyles();

  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel="Amount type">
      {OPTIONS.map((option) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: isSelected }}
            onPress={() => {
              if (option.value !== value) {
                haptics.selection();
                onChange(option.value);
              }
            }}
            hitSlop={styles.hitSlop}
            style={[styles.pill, isSelected && styles.pillSelected]}
          >
            <Text
              variant="caption"
              weight="semibold"
              tone={isSelected ? 'onAccent' : 'muted'}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  pill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.xs,
  },
  pillSelected: {
    backgroundColor: theme.colors.accent,
  },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
}));
