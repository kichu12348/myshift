import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text } from '@/components';
import { haptics } from '@/services';
import { makeStyles } from '@/theme';

export interface FinanceHeaderProps {
  readonly showChartButton: boolean;
  readonly onOpenChart: () => void;
  readonly onOpenCalendar: () => void;
  readonly onOpenTemplates: () => void;
}

/**
 * Top Finance screen header with title and padding-sized Chart, Calendar & Templates buttons.
 */
export function FinanceHeader({
  showChartButton,
  onOpenChart,
  onOpenCalendar,
  onOpenTemplates,
}: FinanceHeaderProps): ReactElement {
  const styles = useStyles();

  return (
    <View style={styles.row}>
      <Text variant="display" weight="semibold">
        Finance
      </Text>
      <View style={styles.actions}>
        {showChartButton ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open check charts"
            onPress={() => {
              haptics.selection();
              onOpenChart();
            }}
            hitSlop={styles.hitSlop}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Icon name="pie-chart" size={20} tone="text" />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open check calendar"
          onPress={() => {
            haptics.selection();
            onOpenCalendar();
          }}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Icon name="calendar" size={20} tone="text" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Manage check templates"
          onPress={() => {
            haptics.selection();
            onOpenTemplates();
          }}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Icon name="layers" size={20} tone="text" />
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  iconButton: {
    padding: theme.sizes.iconButtonPadding,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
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
    opacity: 0.7,
  },
}));
