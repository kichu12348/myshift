import { useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { CheckColorPicker, resolveFinanceColor } from '@/components/CheckColorPicker';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { FINANCE_ICONS, resolveFinanceIcon } from '@/constants';
import { haptics } from '@/services';
import { makeStyles, useTheme } from '@/theme';

export interface FinanceAppearancePickerProps {
  readonly icon: string;
  readonly color: string;
  readonly onSelectIcon: (icon: string) => void;
  readonly onSelectColor: (color: string) => void;
}

/**
 * Collapsible icon and theme color picker for bills and recurring template items.
 * Icons use padding-driven chips and colors reuse the single-row circular swatch picker.
 */
export function FinanceAppearancePicker({
  icon,
  color,
  onSelectIcon,
  onSelectColor,
}: FinanceAppearancePickerProps): ReactElement {
  const [expanded, setExpanded] = useState(false);
  const { theme } = useTheme();
  const styles = useStyles();

  const resolvedIcon = resolveFinanceIcon(icon);
  const resolvedColor = resolveFinanceColor(color, theme);

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Icon & Color"
        accessibilityState={{ expanded }}
        onPress={() => {
          haptics.selection();
          setExpanded((prev) => !prev);
        }}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [styles.toggleRow, pressed && styles.pressed]}
      >
        <View style={styles.toggleLeft}>
          <Icon name={resolvedIcon} size={20} color={resolvedColor} />
          <Text variant="bodySmall" weight="semibold">
            Icon &amp; Color
          </Text>
        </View>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={16} tone="muted" />
      </Pressable>

      {expanded ? (
        <View style={styles.panel}>
          <View style={styles.grid}>
            {FINANCE_ICONS.map((iconOption) => {
              const isSelected = resolvedIcon === iconOption;
              return (
                <Pressable
                  key={iconOption}
                  accessibilityRole="button"
                  accessibilityLabel={`Icon ${iconOption}`}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    haptics.selection();
                    onSelectIcon(iconOption);
                  }}
                  hitSlop={styles.hitSlop}
                  style={({ pressed }) => [
                    styles.iconChip,
                    isSelected && styles.chipSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Icon name={iconOption} size={20} tone={isSelected ? 'accent' : 'text'} />
                </Pressable>
              );
            })}
          </View>
          <View style={styles.divider} />
          <CheckColorPicker color={color} onSelectColor={onSelectColor} showLabel={false} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: {
    gap: theme.spacing.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  toggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  panel: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  iconChip: {
    padding: theme.sizes.iconButtonPadding,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  chipSelected: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentSoft,
  },
  divider: {
    height: theme.sizes.hairline,
    backgroundColor: theme.colors.border,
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
