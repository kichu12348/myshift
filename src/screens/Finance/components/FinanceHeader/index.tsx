import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text } from '@/components';
import { haptics } from '@/services';
import { makeStyles } from '@/theme';

export interface FinanceHeaderProps {
  readonly onOpenPresets: () => void;
  readonly onOpenPaydaySetup: () => void;
}

/**
 * Top header row for Finance screen with Presets and Payday Setup icon actions.
 */
export function FinanceHeader({
  onOpenPresets,
  onOpenPaydaySetup,
}: FinanceHeaderProps): ReactElement {
  const styles = useStyles();

  return (
    <View style={styles.headerRow}>
      <Text variant="display" weight="semibold">
        Finance
      </Text>
      <View style={styles.headerActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Recurring presets"
          onPress={() => {
            haptics.selection();
            onOpenPresets();
          }}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}
        >
          <Icon name="layers" size={20} tone="text" />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Payday setup"
          onPress={() => {
            haptics.selection();
            onOpenPaydaySetup();
          }}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}
        >
          <Icon name="calendar" size={20} tone="text" />
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  iconAction: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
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
