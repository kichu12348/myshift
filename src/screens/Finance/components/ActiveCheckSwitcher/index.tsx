import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text, resolveFinanceColor } from '@/components';
import type { FinanceCheck } from '@/domain';
import { haptics } from '@/services';
import { makeStyles, useTheme } from '@/theme';
import { formatMonthDayRange } from '@/utils';

export interface ActiveCheckSwitcherProps {
  readonly check: FinanceCheck;
  readonly hasPrevious: boolean;
  readonly hasNext: boolean;
  readonly onStep: (delta: -1 | 1) => void;
  readonly onOpenCalendar: () => void;
  readonly onNewCheck: () => void;
}

/**
 * Chronological active check switcher strip with Previous / Check Pill / Next / New (+).
 */
export function ActiveCheckSwitcher({
  check,
  hasPrevious,
  hasNext,
  onStep,
  onOpenCalendar,
  onNewCheck,
}: ActiveCheckSwitcherProps): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();
  const rangeLabel = formatMonthDayRange(check.startDate, check.endDate);
  const dotColor = resolveFinanceColor(check.color, theme);

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous check"
        accessibilityState={{ disabled: !hasPrevious }}
        disabled={!hasPrevious}
        onPress={() => {
          haptics.selection();
          onStep(-1);
        }}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [
          styles.stepButton,
          !hasPrevious && styles.disabled,
          pressed && hasPrevious && styles.pressed,
        ]}
      >
        <Icon name="chevron-left" size={24} tone={hasPrevious ? 'text' : 'muted'} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Active check ${check.name}, ${rangeLabel}`}
        onPress={() => {
          haptics.selection();
          onOpenCalendar();
        }}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [styles.centerPill, pressed && styles.pressed]}
      >
        <View style={styles.pillTitleRow}>
          <View style={[styles.colorDot, { backgroundColor: dotColor }]} />
          <Text
            variant="bodySmall"
            weight="semibold"
            numberOfLines={1}
            ellipsizeMode="tail"
            style={styles.centerText}
          >
            {check.name}
          </Text>
        </View>
        <Text variant="caption" tone="muted" tabularNums numberOfLines={1}>
          {rangeLabel}
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next check"
        accessibilityState={{ disabled: !hasNext }}
        disabled={!hasNext}
        onPress={() => {
          haptics.selection();
          onStep(1);
        }}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [
          styles.stepButton,
          !hasNext && styles.disabled,
          pressed && hasNext && styles.pressed,
        ]}
      >
        <Icon name="chevron-right" size={24} tone={hasNext ? 'text' : 'muted'} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New check"
        onPress={() => {
          haptics.selection();
          onNewCheck();
        }}
        hitSlop={styles.hitSlop}
        style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
      >
        <Icon name="plus" size={20} tone="accent" />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
  },
  stepButton: { padding: theme.sizes.iconButtonPadding, borderRadius: theme.radius.full },
  centerPill: {
    flex: theme.sizes.flexUnit,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  pillTitleRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  centerText: { flexShrink: theme.sizes.flexUnit },
  colorDot: {
    width: theme.sizes.templateDot,
    height: theme.sizes.templateDot,
    borderRadius: theme.radius.full,
  },
  addButton: {
    padding: theme.sizes.iconButtonPadding,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.accent,
  },
  disabled: { opacity: 0.35 },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
  pressed: { opacity: 0.7 },
}));
