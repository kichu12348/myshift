import { useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { DatePickerModal, FinanceField, FinanceSheet, Icon, Text } from '@/components';
import { addDays, parseAmount, type FinanceSettings, type LocalDate } from '@/domain';
import { useFinanceAction } from '@/hooks';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';
import { formatDateWithMonthShort } from '@/utils';

export interface PaydaySetupSheetProps {
  readonly settings: FinanceSettings;
  readonly activePaycheckKey: LocalDate;
  readonly onSavedAnchor: (anchorDate: LocalDate) => void;
  readonly onClose: () => void;
}

/**
 * Tiny 2-field setup sheet for biweekly anchor payday and default paycheck deposit.
 */
export function PaydaySetupSheet({
  settings,
  activePaycheckKey,
  onSavedAnchor,
  onClose,
}: PaydaySetupSheetProps): ReactElement {
  const styles = useStyles();
  const action = useFinanceAction();
  const [anchorDate, setAnchorDate] = useState<LocalDate>(settings.anchorPaydayDate);
  const [amountText, setAmountText] = useState(() => String(settings.defaultPaycheckAmount));
  const [pickerVisible, setPickerVisible] = useState(false);

  const parsedAmount = parseAmount(amountText);

  const handleSave = (): void => {
    if (parsedAmount === null) {
      return;
    }
    void action.run(async () => {
      await useFinanceStore
        .getState()
        .updatePaydaySetup(anchorDate, parsedAmount, activePaycheckKey);
      haptics.success();
      onSavedAnchor(anchorDate);
    }, onClose);
  };

  return (
    <FinanceSheet
      visible
      title="Payday Setup"
      subtitle="Paid every 14 days from this anchor date"
      saveLabel="Save"
      saveDisabled={parsedAmount === null || action.busy}
      onSave={handleSave}
      onClose={onClose}
      error={action.error}
      expandable={false}
    >
      <View style={styles.field}>
        <Text variant="bodySmall" weight="semibold">
          Next Payday
        </Text>
        <View style={styles.dateRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous payday day"
            onPress={() => {
              haptics.selection();
              setAnchorDate((prev) => addDays(prev, -1));
            }}
            hitSlop={styles.hitSlop}
            style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
          >
            <Icon name="chevron-left" size={18} tone="text" />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Choose payday date, current ${formatDateWithMonthShort(anchorDate)}`}
            onPress={() => {
              haptics.selection();
              setPickerVisible(true);
            }}
            hitSlop={styles.hitSlop}
            style={({ pressed }) => [styles.dateCenter, pressed && styles.pressed]}
          >
            <Icon name="calendar" size={16} tone="accent" />
            <Text variant="body" weight="semibold" tabularNums>
              {formatDateWithMonthShort(anchorDate)}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next payday day"
            onPress={() => {
              haptics.selection();
              setAnchorDate((prev) => addDays(prev, 1));
            }}
            hitSlop={styles.hitSlop}
            style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
          >
            <Icon name="chevron-right" size={18} tone="text" />
          </Pressable>
        </View>
      </View>

      <FinanceField
        label="Default Paycheck Amount"
        accessibilityLabel="Default paycheck amount"
        numeric
        prefix="$"
        value={amountText}
        onChangeText={setAmountText}
        placeholder="2500"
      />

      <DatePickerModal
        visible={pickerVisible}
        title="Select Payday"
        selectedDate={anchorDate}
        onConfirm={(picked) => setAnchorDate(picked)}
        onClose={() => setPickerVisible(false)}
      />
    </FinanceSheet>
  );
}

const useStyles = makeStyles((theme) => ({
  field: {
    gap: theme.spacing.xs,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  stepButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  dateCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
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
