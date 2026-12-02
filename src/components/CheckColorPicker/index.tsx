import type { ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { FINANCE_COLOR_OPTIONS } from '@/constants';
import { haptics } from '@/services';
import { makeStyles, resolveShiftColor, useTheme, type Theme } from '@/theme';

export function resolveFinanceColor(color: string, theme: Theme): string {
  const normalized = color.trim().toLowerCase();
  if (
    normalized === 'blue' ||
    normalized === 'accent' ||
    normalized === 'primary' ||
    normalized === 'info'
  ) {
    return theme.colors.accent;
  }
  if (normalized === 'purple' || normalized === 'secondary' || normalized === 'lavender') {
    return theme.colors.secondary;
  }
  if (normalized === 'emerald' || normalized === 'success' || normalized === 'green') {
    return theme.colors.success;
  }
  if (normalized === 'amber' || normalized === 'warning') {
    return theme.colors.warning;
  }
  if (
    normalized === 'rose' ||
    normalized === 'danger' ||
    normalized === 'error' ||
    normalized === 'red'
  ) {
    return theme.colors.danger;
  }
  return resolveShiftColor(color, theme.mode);
}

export interface CheckColorPickerProps {
  readonly color: string;
  readonly onSelectColor: (color: string) => void;
  readonly showLabel?: boolean | undefined;
}

/**
 * Single-row circular color swatches with an outer selection ring and checkmark
 * for checks, bills, and custom check templates.
 */
export function CheckColorPicker({
  color,
  onSelectColor,
  showLabel = true,
}: CheckColorPickerProps): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();
  const selectedKey = color.trim().toLowerCase();

  return (
    <View style={styles.container}>
      {showLabel ? (
        <Text variant="bodySmall" weight="semibold">
          Color
        </Text>
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {FINANCE_COLOR_OPTIONS.map((option) => {
          const isSelected = option.key.toLowerCase() === selectedKey;
          const swatchColor = resolveFinanceColor(option.key, theme);
          return (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              accessibilityLabel={`Color ${option.label}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                haptics.selection();
                onSelectColor(option.key);
              }}
              hitSlop={styles.hitSlop}
              style={({ pressed }) => [
                styles.ring,
                isSelected && { borderColor: swatchColor },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.swatch, { backgroundColor: swatchColor }]}>
                {isSelected ? <Icon name="check" size={16} tone="onAccent" /> : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: {
    gap: theme.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexGrow: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
  ring: {
    padding: theme.sizes.cellPadding,
    borderRadius: theme.radius.full,
    borderWidth: theme.sizes.selectedBorder,
    borderColor: 'transparent',
  },
  swatch: {
    width: theme.sizes.financeColorSwatch,
    height: theme.sizes.financeColorSwatch,
    borderRadius: theme.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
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
