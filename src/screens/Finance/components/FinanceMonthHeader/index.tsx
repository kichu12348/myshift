import type { ReactElement } from 'react';
import { View, Pressable } from 'react-native';
import { Icon, Text } from '@/components';
import { makeStyles } from '@/theme';
interface Props {
  monthTitle: string;
  goToCurrentMonth: () => void;
  goToPreviousMonth: () => void;
  goToNextMonth: () => void;
}
export function FinanceMonthHeader({
  monthTitle,
  goToCurrentMonth,
  goToPreviousMonth,
  goToNextMonth,
}: Props): ReactElement {
  const styles = useStyles();
  return (
    <View style={styles.topHeader}>
      <View style={styles.headerLeft}>
        <Text variant="display" weight="semibold">
          Finance
        </Text>
        <View style={styles.monthSubtitleRow}>
          <Text variant="body" tone="muted">
            {monthTitle}
          </Text>
        </View>
      </View>

      <View style={styles.headerRightControls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Today"
          onPress={goToCurrentMonth}
          style={({ pressed }) => [styles.headerCircleButton, pressed && styles.pressed]}
          hitSlop={styles.hitSlop}
        >
          <Icon name="calendar" size={18} tone="muted" />
        </Pressable>

        <View style={styles.stepperPill}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            onPress={goToPreviousMonth}
            style={({ pressed }) => [styles.stepperButton, pressed && styles.pressed]}
            hitSlop={styles.hitSlop}
          >
            <Icon name="chevron-left" size={16} tone="muted" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            onPress={goToNextMonth}
            style={({ pressed }) => [styles.stepperButton, pressed && styles.pressed]}
            hitSlop={styles.hitSlop}
          >
            <Icon name="chevron-right" size={16} tone="muted" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  headerLeft: {
    gap: theme.spacing.xs,
  },
  monthSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  headerRightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  headerCircleButton: {
    width: theme.sizes.touchTarget,
    height: theme.sizes.touchTarget,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperPill: {
    height: theme.sizes.touchTarget,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.full,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xs,
  },
  stepperButton: {
    width: theme.sizes.touchTarget,
    height: theme.sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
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
