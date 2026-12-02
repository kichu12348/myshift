import { useState, type ReactElement } from 'react';
import {
  Button,
  FinanceAppearancePicker,
  FinanceField,
  FinanceModal,
  ValueModeToggle,
} from '@/components';
import { DEFAULT_FINANCE_COLOR, DEFAULT_FINANCE_ICON } from '@/constants';
import {
  isFinanceAllocationFields,
  parseAmount,
  type FinanceAllocationFields,
  type FinanceTemplateItem,
  type FinanceValueMode,
} from '@/domain';
import { useFinanceAction } from '@/hooks';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';

export interface TemplateItemEditorModalProps {
  readonly templateId: string;
  readonly item: FinanceTemplateItem | null;
  readonly onClose: () => void;
}

/**
 * Full-screen 3-zone modal to add or edit a bill/allocation inside a custom check template.
 */
export function TemplateItemEditorModal({
  templateId,
  item,
  onClose,
}: TemplateItemEditorModalProps): ReactElement {
  const action = useFinanceAction();
  const [name, setName] = useState(item?.name ?? '');
  const [amountText, setAmountText] = useState(item !== null ? String(item.value) : '');
  const [valueMode, setValueMode] = useState<FinanceValueMode>(item?.valueMode ?? 'fixed');
  const [icon, setIcon] = useState(item?.icon ?? DEFAULT_FINANCE_ICON);
  const [color, setColor] = useState(item?.color ?? DEFAULT_FINANCE_COLOR);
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

  const handleSave = (): void => {
    if (!isValid) return;
    void action.run(async () => {
      await useFinanceStore.getState().saveTemplateItem(templateId, {
        ...draft,
        ...(item !== null ? { id: item.id } : {}),
      });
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
      await useFinanceStore.getState().deleteTemplateItem(item.id);
      haptics.selection();
    }, onClose);
  };

  return (
    <FinanceModal
      visible
      title={item !== null ? 'Edit Template Bill' : 'New Template Bill'}
      closeLabel="Close template bill editor"
      onClose={onClose}
      error={action.error}
    >
      <FinanceField
        label="Name"
        accessibilityLabel="Template bill name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Rent"
        autoFocus={item === null}
      />
      <FinanceField
        label="Amount"
        accessibilityLabel="Template bill amount"
        numeric
        prefix={valueMode === 'fixed' ? '$' : '%'}
        value={amountText}
        onChangeText={setAmountText}
        placeholder="0.00"
        trailing={<ValueModeToggle value={valueMode} onChange={setValueMode} />}
      />
      <FinanceAppearancePicker
        icon={icon}
        color={color}
        onSelectIcon={setIcon}
        onSelectColor={setColor}
      />
      <Button
        label={'Save'}
        variant="primary"
        disabled={!isValid || action.busy}
        onPress={handleSave}
      />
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
