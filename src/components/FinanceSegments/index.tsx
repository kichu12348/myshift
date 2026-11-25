import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { Text } from '@/components/Text';
import { makeStyles } from '@/theme';
import { haptics } from '@/services';

interface Props<T extends string | number> {
  readonly label: string;
  readonly showLabel?: boolean;
  readonly options: readonly {
    label: string;
    value: T;
    accessibilityLabel?: string;
    icon?: IconName;
  }[];
  readonly value: T;
  readonly onChange: (value: T) => void;
}
export function FinanceSegments<T extends string | number>({
  label,
  showLabel = false,
  options,
  value,
  onChange,
}: Props<T>): ReactElement {
  const styles = useStyles();
  return (
    <View style={styles.group}>
      {showLabel && (
        <Text variant="bodySmall" weight="semibold">
          {label}
        </Text>
      )}
      <View style={styles.track} accessibilityLabel={label}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityLabel={option.accessibilityLabel ?? option.label}
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) {
                  haptics.selection();
                  onChange(option.value);
                }
              }}
              style={[styles.segment, selected && styles.selected]}
            >
              {option.icon && (
                <Icon name={option.icon} size={16} tone={selected ? 'onAccent' : 'muted'} />
              )}
              <Text
                variant="caption"
                weight={selected ? 'semibold' : 'regular'}
                tone={selected ? 'onAccent' : 'muted'}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  group: { gap: theme.spacing.xs },
  track: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceRaised,
    borderRadius: theme.radius.full,
    padding: theme.sizes.pillPaddingCompact,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  segment: {
    flex: 1,
    minHeight: theme.sizes.touchTarget,
    minWidth: theme.sizes.touchTarget,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: theme.spacing.xs,
    borderRadius: theme.radius.full,
  },
  selected: { backgroundColor: theme.colors.primary },
}));
