import { useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import {
  Button,
  FinanceAppearancePicker,
  FinanceField,
  FinanceSheet,
  Text,
  ValueModeToggle,
} from '@/components';
import { DEFAULT_FINANCE_ICON, formatPresetSlotLabel } from '@/constants';
import {
  isFinanceAllocationFields,
  parseAmount,
  type FinanceAllocationFields,
  type FinancePreset,
  type FinanceValueMode,
  type PresetSlot,
} from '@/domain';
import { useFinanceAction } from '@/hooks';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';

export interface PresetEditorSheetProps {
  readonly preset: FinancePreset | null;
  readonly defaultSlot: PresetSlot;
  readonly onClose: () => void;
}

const SLOT_OPTIONS: readonly PresetSlot[] = ['A', 'B', 'C', 'ALL'];

export function PresetEditorSheet({
  preset,
  defaultSlot,
  onClose,
}: PresetEditorSheetProps): ReactElement {
  const styles = useStyles();
  const action = useFinanceAction();
  const [name, setName] = useState(preset?.name ?? '');
  const [amountText, setAmountText] = useState(preset !== null ? String(preset.value) : '');
  const [valueMode, setValueMode] = useState<FinanceValueMode>(preset?.valueMode ?? 'fixed');
  const [slot, setSlot] = useState<PresetSlot>(preset?.slot ?? defaultSlot);
  const [icon, setIcon] = useState(preset?.icon ?? DEFAULT_FINANCE_ICON);
  const [color, setColor] = useState(preset?.color ?? 'Steel blue');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const parsedValue = parseAmount(amountText);
  const draft: FinanceAllocationFields = {
    name: name.trim(),
    category: preset?.category ?? 'bill',
    valueMode,
    value: parsedValue ?? 0,
    icon,
    color,
  };
  const isValid = parsedValue !== null && isFinanceAllocationFields(draft);

  const handleSave = (): void => {
    if (!isValid) return;
    void action.run(async () => {
      await useFinanceStore
        .getState()
        .savePreset({ ...draft, slot, ...(preset !== null ? { id: preset.id } : {}) });
      haptics.success();
    }, onClose);
  };

  const handleDelete = (): void => {
    if (preset === null) return;
    if (!confirmDelete) {
      haptics.warning();
      setConfirmDelete(true);
      return;
    }
    void action.run(async () => {
      await useFinanceStore.getState().deletePreset(preset.id);
      haptics.selection();
    }, onClose);
  };

  return (
    <FinanceSheet
      visible
      title={preset !== null ? 'Edit Preset' : 'New Preset'}
      saveDisabled={!isValid || action.busy}
      onSave={handleSave}
      onClose={onClose}
      error={action.error}
      footer={
        preset !== null ? (
          <Button
            label={confirmDelete ? 'Confirm Delete' : 'Delete'}
            variant="danger"
            disabled={action.busy}
            onPress={handleDelete}
          />
        ) : undefined
      }
    >
      <View style={styles.slotSection}>
        <Text variant="bodySmall" weight="semibold">
          Applies to
        </Text>
        <View style={styles.slotGrid} accessibilityRole="radiogroup" accessibilityLabel="Preset slot">
          {SLOT_OPTIONS.map((option) => {
            const isSelected = slot === option;
            const label = formatPresetSlotLabel(option);
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  haptics.selection();
                  setSlot(option);
                }}
                hitSlop={styles.hitSlop}
                style={[styles.slotChip, isSelected && styles.slotChipSelected]}
              >
                <Text variant="caption" weight="semibold" tone={isSelected ? 'onAccent' : 'text'}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <FinanceField
        label="Name"
        accessibilityLabel="Preset name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Rent"
        autoFocus={preset === null}
      />
      <FinanceField
        label="Amount"
        accessibilityLabel="Preset amount"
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
    </FinanceSheet>
  );
}

const useStyles = makeStyles((theme) => ({
  slotSection: {
    gap: theme.spacing.xs,
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  slotChip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  slotChipSelected: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
}));
