import { useState, type ReactElement } from 'react';
import { View } from 'react-native';
import {
  Button,
  Card,
  FinanceAppearancePicker,
  FinanceField,
  FinanceSheet,
  Switch,
  Text,
  ValueModeToggle,
} from '@/components';
import { DEFAULT_FINANCE_ICON, formatPaycheckSlotLabel } from '@/constants';
import {
  isFinanceAllocationFields,
  parseAmount,
  previewRemainingBalance,
  type FinanceAllocationFields,
  type FinanceValueMode,
  type Paycheck,
  type PaycheckItem,
} from '@/domain';
import { useFinanceAction } from '@/hooks';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';
import { formatCurrency } from '@/utils';

export interface BillEditorSheetProps {
  readonly paycheck: Paycheck;
  readonly items: readonly PaycheckItem[];
  readonly item: PaycheckItem | null;
  readonly onClose: () => void;
}

export function BillEditorSheet({
  paycheck,
  items,
  item,
  onClose,
}: BillEditorSheetProps): ReactElement {
  const styles = useStyles();
  const action = useFinanceAction();
  const [name, setName] = useState(item?.name ?? '');
  const [amountText, setAmountText] = useState(item !== null ? String(item.value) : '');
  const [valueMode, setValueMode] = useState<FinanceValueMode>(item?.valueMode ?? 'fixed');
  const [icon, setIcon] = useState(item?.icon ?? DEFAULT_FINANCE_ICON);
  const [color, setColor] = useState(item?.color ?? 'Steel blue');
  const [repeat, setRepeat] = useState(item === null ? true : item.presetId !== null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const parsedValue = parseAmount(amountText);
  const draft: FinanceAllocationFields = {
    name: name.trim(),
    category: item?.category ?? 'bill',
    valueMode,
    value: parsedValue ?? 0,
    icon,
    color,
  };
  const isValid = parsedValue !== null && isFinanceAllocationFields(draft);
  const previewLeft = previewRemainingBalance(paycheck.amount, items, draft, item?.id);
  const slotLabel = formatPaycheckSlotLabel(paycheck.slot);

  const handleSave = (): void => {
    if (!isValid) return;
    void action.run(async () => {
      await useFinanceStore.getState().savePaycheckItem(
        paycheck.paycheckKey,
        { ...draft, ...(item !== null ? { id: item.id, presetId: item.presetId } : {}) },
        repeat,
      );
      haptics.success();
    }, onClose);
  };

  const handleDelete = (): void => {
    if (item === null) return;
    if (!confirmDelete) {
      haptics.warning();
      setConfirmDelete(true);
      return;
    }
    void action.run(async () => {
      await useFinanceStore.getState().deletePaycheckItem(paycheck.paycheckKey, item.id);
      haptics.selection();
    }, onClose);
  };

  return (
    <FinanceSheet
      visible
      title={item !== null ? 'Edit Bill' : 'New Bill'}
      saveDisabled={!isValid || action.busy}
      onSave={handleSave}
      onClose={onClose}
      error={action.error}
      footer={
        item !== null ? (
          <Button
            label={confirmDelete ? 'Confirm Delete' : 'Delete'}
            variant="danger"
            disabled={action.busy}
            onPress={handleDelete}
          />
        ) : undefined
      }
    >
      <FinanceField
        label="Name"
        accessibilityLabel="Bill name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Rent"
        autoFocus={item === null}
      />
      <FinanceField
        label="Amount"
        accessibilityLabel="Bill amount"
        numeric
        prefix={valueMode === 'fixed' ? '$' : '%'}
        value={amountText}
        onChangeText={setAmountText}
        placeholder="0.00"
        trailing={<ValueModeToggle value={valueMode} onChange={setValueMode} />}
      />
      <Card style={styles.previewCard}>
        <Text variant="bodySmall" tone="muted">
          Left after this bill
        </Text>
        <Text
          variant="title"
          weight="semibold"
          tone={previewLeft < 0 ? 'danger' : 'success'}
          tabularNums
        >
          {formatCurrency(previewLeft)}
        </Text>
      </Card>
      <FinanceAppearancePicker
        icon={icon}
        color={color}
        onSelectIcon={setIcon}
        onSelectColor={setColor}
      />
      <View style={styles.switchRow}>
        <View style={styles.switchLabels}>
          <Text variant="bodySmall" weight="semibold">
            {`Repeat on future ${slotLabel}`}
          </Text>
          <Text variant="caption" tone="muted">
            {`Syncs to future ${slotLabel} paychecks`}
          </Text>
        </View>
        <Switch
          value={repeat}
          onValueChange={setRepeat}
          accessibilityLabel={`Repeat on future ${slotLabel}`}
        />
      </View>
    </FinanceSheet>
  );
}

const useStyles = makeStyles((theme) => ({
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  switchLabels: {
    flex: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
}));
