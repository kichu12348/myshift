import { useState, type ReactElement } from 'react';
import { View } from 'react-native';
import {
  Button,
  Card,
  FinanceAppearancePicker,
  FinanceField,
  FinanceModal,
  Switch,
  Text,
  ValueModeToggle,
} from '@/components';
import { DEFAULT_FINANCE_COLOR, DEFAULT_FINANCE_ICON } from '@/constants';
import {
  isFinanceAllocationFields,
  parseAmount,
  previewRemainingBalance,
  type FinanceCheck,
  type FinanceCheckItem,
  type FinanceValueMode,
} from '@/domain';
import { useFinanceAction } from '@/hooks';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';
import { formatCurrency } from '@/utils';

export interface BillEditorModalProps {
  readonly check: FinanceCheck;
  readonly effectiveIncome: number;
  readonly items: readonly FinanceCheckItem[];
  readonly item: FinanceCheckItem | null;
  readonly onClose: () => void;
}

/**
 * Full-screen 3-zone modal to add or edit a bill on a check,
 * with live balance preview, optional template sync, and pinned Save CTA.
 */
export function BillEditorModal({
  check,
  effectiveIncome,
  items,
  item,
  onClose,
}: BillEditorModalProps): ReactElement {
  const styles = useStyles();
  const action = useFinanceAction();
  const [name, setName] = useState(item?.name ?? '');
  const [amountText, setAmountText] = useState(item !== null ? String(item.value) : '');
  const [valueMode, setValueMode] = useState<FinanceValueMode>(item?.valueMode ?? 'fixed');
  const [icon, setIcon] = useState(item?.icon ?? DEFAULT_FINANCE_ICON);
  const [color, setColor] = useState(item?.color ?? DEFAULT_FINANCE_COLOR);
  const [syncToTemplate, setSyncToTemplate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const parsedValue = parseAmount(amountText);
  const draft = {
    name: name.trim(),
    category: item?.category ?? ('bill' as const),
    valueMode,
    value: parsedValue ?? 0,
    icon,
    color,
  };
  const isValid = parsedValue !== null && isFinanceAllocationFields(draft);
  const previewLeft = previewRemainingBalance(effectiveIncome, items, draft, item?.id);
  const canSync = (item?.templateItemId ?? null) !== null || check.templateId !== null;

  const handleSave = (): void => {
    if (!isValid) return;
    void action.run(async () => {
      await useFinanceStore.getState().saveCheckItem(
        check.id,
        {
          ...draft,
          ...(item !== null ? { id: item.id, templateItemId: item.templateItemId } : {}),
        },
        canSync && syncToTemplate,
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
      await useFinanceStore.getState().deleteCheckItem(item.id);
      haptics.selection();
    }, onClose);
  };

  return (
    <FinanceModal
      visible
      title={item !== null ? 'Edit Bill' : 'New Bill'}
      closeLabel="Close bill editor"
      saveDisabled={!isValid || action.busy}
      onClose={onClose}
      error={action.error}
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
      {canSync ? (
        <View style={styles.switchRow}>
          <View style={styles.switchLabels}>
            <Text variant="bodySmall" weight="semibold">
              Also update template
            </Text>
            <Text variant="caption" tone="muted">
              Keep this change for future checks
            </Text>
          </View>
          <Switch
            value={syncToTemplate}
            onValueChange={setSyncToTemplate}
            accessibilityLabel="Also update template"
          />
        </View>
      ) : null}

      <Button label={'Save Bill'} variant="primary" onPress={handleSave} disabled={action.busy} />

      {item !== null ? (
        <Button
          label={confirmDelete ? 'Confirm Delete' : 'Delete'}
          variant="danger"
          disabled={action.busy}
          onPress={handleDelete}
        />
      ) : null}
    </FinanceModal>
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
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  switchLabels: { flex: theme.sizes.flexUnit, gap: theme.spacing.xs },
}));
