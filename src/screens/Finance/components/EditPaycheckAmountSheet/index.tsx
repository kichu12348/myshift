import { useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { FinanceField, FinanceSheet, Switch, Text } from '@/components';
import { parseAmount, type Paycheck } from '@/domain';
import { useFinanceAction } from '@/hooks';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';

export interface EditPaycheckAmountSheetProps {
  readonly paycheck: Paycheck;
  readonly onClose: () => void;
}

/**
 * Simple bottom sheet to edit a single paycheck deposit amount
 * with an optional switch to apply it as the new default for future checks.
 */
export function EditPaycheckAmountSheet({
  paycheck,
  onClose,
}: EditPaycheckAmountSheetProps): ReactElement {
  const styles = useStyles();
  const action = useFinanceAction();
  const [amountText, setAmountText] = useState(() => String(paycheck.amount));
  const [makeDefault, setMakeDefault] = useState(false);

  const parsed = parseAmount(amountText);

  const handleSave = (): void => {
    if (parsed === null) {
      return;
    }
    void action.run(async () => {
      await useFinanceStore
        .getState()
        .updatePaycheckAmount(paycheck.paycheckKey, parsed, makeDefault);
      haptics.success();
    }, onClose);
  };

  return (
    <FinanceSheet
      visible
      title="Paycheck Amount"
      saveLabel="Save"
      saveDisabled={parsed === null || action.busy}
      onSave={handleSave}
      onClose={onClose}
      error={action.error}
      expandable={false}
    >
      <FinanceField
        label="Take-home deposit"
        accessibilityLabel="Paycheck amount"
        numeric
        prefix="$"
        value={amountText}
        onChangeText={setAmountText}
        placeholder="2500"
        autoFocus
      />

      <View style={styles.switchRow}>
        <View style={styles.switchLabels}>
          <Text variant="bodySmall" weight="semibold">
            Use as default for future checks
          </Text>
          <Text variant="caption" tone="muted">
            Updates future uncustomized paychecks
          </Text>
        </View>
        <Switch
          value={makeDefault}
          onValueChange={setMakeDefault}
          accessibilityLabel="Use as default for future checks"
        />
      </View>
    </FinanceSheet>
  );
}

const useStyles = makeStyles((theme) => ({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  switchLabels: {
    flex: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
}));
