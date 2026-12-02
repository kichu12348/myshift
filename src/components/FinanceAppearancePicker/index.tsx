import { useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { FINANCE_ICONS, resolveFinanceIcon } from '@/constants';
import { makeStyles, resolveShiftColor, shiftColorPresets, useTheme, type Theme } from '@/theme';

export interface FinanceAppearancePickerProps {
  readonly icon: string;
  readonly color: string;
  readonly onSelectIcon: (icon: string) => void;
  readonly onSelectColor: (color: string) => void;
}

export function resolveFinanceColor(color: string, theme: Theme): string {
  const normalized = color.trim().toLowerCase();
  if (normalized === 'accent') return theme.colors.accent;
  if (normalized === 'primary') return theme.colors.primary;
  if (normalized === 'secondary') return theme.colors.secondary;
  if (normalized === 'success') return theme.colors.success;
  if (normalized === 'warning') return theme.colors.warning;
  if (normalized === 'danger') return theme.colors.danger;
  if (normalized === 'info') return theme.colors.info;
  return resolveShiftColor(color, theme.mode);
}

/**
 * Collapsible icon and theme color picker for bills and recurring presets.
 * All interactive pills scale from padding without fixed dimensions.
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
        onPress={() => setExpanded((prev) => !prev)}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [styles.toggleRow, pressed && styles.pressed]}
      >
        <View style={styles.toggleLeft}>
          <Icon name={resolvedIcon} size={18} color={resolvedColor} />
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
                  onPress={() => onSelectIcon(iconOption)}
                  hitSlop={styles.hitSlop}
                  style={[styles.iconChip, isSelected && styles.chipSelected]}
                >
                  <Icon name={iconOption} size={18} tone={isSelected ? 'accent' : 'text'} />
                </Pressable>
              );
            })}
          </View>
          <View style={styles.grid}>
            {shiftColorPresets.map((preset) => {
              const isSelected =
                preset.name.toLowerCase() === color.trim().toLowerCase() ||
                preset.light.toLowerCase() === color.trim().toLowerCase();
              const dotColor = resolveShiftColor(preset.name, theme.mode);
              return (
                <Pressable
                  key={preset.name}
                  accessibilityRole="button"
                  accessibilityLabel={`Color ${preset.name}`}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => onSelectColor(preset.name)}
                  hitSlop={styles.hitSlop}
                  style={[styles.colorChip, isSelected && styles.chipSelected]}
                >
                  <View style={[styles.colorDot, { backgroundColor: dotColor }]} />
                  <Text variant="caption" weight={isSelected ? 'semibold' : 'regular'}>
                    {preset.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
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
    borderRadius: theme.radius.sm,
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
    paddingTop: theme.spacing.xs,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  iconChip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  colorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  chipSelected: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accent,
  },
  colorDot: {
    width: theme.sizes.templateDot,
    height: theme.sizes.templateDot,
    borderRadius: theme.radius.full,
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
