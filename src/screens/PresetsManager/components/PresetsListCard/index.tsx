import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text, resolveFinanceColor } from '@/components';
import { formatPaycheckSlotLabel, resolveFinanceIcon } from '@/constants';
import type { FinancePreset, PaycheckSlot } from '@/domain';
import { makeStyles, useTheme } from '@/theme';
import { formatCurrency } from '@/utils';

export interface PresetsListCardProps {
  readonly presets: readonly FinancePreset[];
  readonly selectedSlot: PaycheckSlot;
  readonly onEdit: (preset: FinancePreset) => void;
}

/**
 * Grouped card listing recurring presets for the selected paycheck slot.
 */
export function PresetsListCard({
  presets,
  selectedSlot,
  onEdit,
}: PresetsListCardProps): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();

  return (
    <View style={styles.listCard}>
      {presets.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text variant="bodySmall" tone="muted">
            {`No recurring bills for ${formatPaycheckSlotLabel(selectedSlot)}.`}
          </Text>
        </View>
      ) : (
        presets.map((preset, index) => (
          <View key={preset.id}>
            {index > 0 ? <View style={styles.divider} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Edit preset ${preset.name}`}
              onPress={() => onEdit(preset)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Icon
                name={resolveFinanceIcon(preset.icon)}
                size={18}
                color={resolveFinanceColor(preset.color, theme)}
              />
              <View style={styles.rowCenter}>
                <Text variant="body" weight="semibold" numberOfLines={1}>
                  {preset.name}
                </Text>
                {preset.slot === 'ALL' ? (
                  <Text variant="caption" tone="muted">
                    Every paycheck
                  </Text>
                ) : null}
              </View>
              <Text variant="body" weight="semibold" tabularNums>
                {preset.valueMode === 'percentage'
                  ? `${preset.value}%`
                  : formatCurrency(preset.value)}
              </Text>
              <Icon name="chevron-right" size={16} tone="muted" />
            </Pressable>
          </View>
        ))
      )}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  listCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  divider: {
    height: theme.sizes.hairline,
    backgroundColor: theme.colors.border,
    marginHorizontal: theme.spacing.md,
  },
  emptyBox: {
    padding: theme.spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  rowCenter: {
    flex: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
}));
