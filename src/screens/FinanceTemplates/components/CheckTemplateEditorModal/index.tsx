import { useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { Button, CheckColorPicker, FinanceField, FinanceModal } from '@/components';
import { DEFAULT_FINANCE_COLOR } from '@/constants';
import { parseOptionalPositiveInt, type FinanceCheckTemplate } from '@/domain';
import { useFinanceAction } from '@/hooks';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';

export interface CheckTemplateEditorModalProps {
  readonly template: FinanceCheckTemplate | null;
  readonly onClose: () => void;
}

/**
 * Full-screen 3-zone modal to add or edit a custom check template
 * (name, single-row color swatch, optional default duration and days).
 */
export function CheckTemplateEditorModal({
  template,
  onClose,
}: CheckTemplateEditorModalProps): ReactElement {
  const styles = useStyles();
  const action = useFinanceAction();
  const [name, setName] = useState(template?.name ?? '');
  const [color, setColor] = useState(template?.color ?? DEFAULT_FINANCE_COLOR);
  const [durationText, setDurationText] = useState(
    template?.defaultDurationDays != null ? String(template.defaultDurationDays) : '',
  );
  const [startDayText, setStartDayText] = useState(
    template?.defaultStartDay != null ? String(template.defaultStartDay) : '',
  );
  const [endDayText, setEndDayText] = useState(
    template?.defaultEndDay != null ? String(template.defaultEndDay) : '',
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const durationValid =
    durationText.trim().length === 0 || parseOptionalPositiveInt(durationText, 1, 366) !== null;
  const startDayValid =
    startDayText.trim().length === 0 || parseOptionalPositiveInt(startDayText, 1, 31) !== null;
  const endDayValid =
    endDayText.trim().length === 0 || parseOptionalPositiveInt(endDayText, 1, 31) !== null;

  const isValid = name.trim().length > 0 && durationValid && startDayValid && endDayValid;

  const handleSave = (): void => {
    if (!isValid) return;
    void action.run(async () => {
      await useFinanceStore.getState().saveCheckTemplate({
        ...(template !== null ? { id: template.id } : {}),
        name: name.trim(),
        color,
        defaultDurationDays: parseOptionalPositiveInt(durationText, 1, 366),
        defaultStartDay: parseOptionalPositiveInt(startDayText, 1, 31),
        defaultEndDay: parseOptionalPositiveInt(endDayText, 1, 31),
      });
      haptics.success();
    }, onClose);
  };

  const handleDelete = (): void => {
    if (template === null) return;
    if (!confirmDelete) {
      haptics.warning();
      setConfirmDelete(true);
      return;
    }
    void action.run(async () => {
      await useFinanceStore.getState().deleteCheckTemplate(template.id);
      haptics.selection();
    }, onClose);
  };

  return (
    <FinanceModal
      visible
      title={template !== null ? 'Edit Template' : 'New Template'}
      closeLabel="Close template editor"

      onClose={onClose}
      error={action.error}
    >
      <FinanceField
        label="Template Name"
        accessibilityLabel="Template name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Paycheck 1"
        autoFocus={template === null}
      />
      <CheckColorPicker color={color} onSelectColor={setColor} />
      <FinanceField
        label="Default Length (Days)"
        accessibilityLabel="Default length in days"
        numeric
        value={durationText}
        onChangeText={setDurationText}
        placeholder="14 (optional)"
      />
      <View style={styles.daysRow}>
        <View style={styles.dayCol}>
          <FinanceField
            label="Fixed Start Day"
            accessibilityLabel="Fixed start day"
            numeric
            value={startDayText}
            onChangeText={setStartDayText}
            placeholder="1..31"
          />
        </View>
        <View style={styles.dayCol}>
          <FinanceField
            label="Fixed End Day"
            accessibilityLabel="Fixed end day"
            numeric
            value={endDayText}
            onChangeText={setEndDayText}
            placeholder="1..31"
          />
        </View>
      </View>
      <Button
        label={'Save'}
        variant="primary"
        disabled={!isValid || action.busy}
        onPress={handleSave}
      />
      {template !== null ? (
        <Button
          label={confirmDelete ? 'Confirm Delete' : 'Delete Template'}
          variant="danger"
          disabled={action.busy}
          onPress={handleDelete}
        />
      ) : null}
    </FinanceModal>
  );
}

const useStyles = makeStyles((theme) => ({
  daysRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  dayCol: {
    flex: theme.sizes.flexUnit,
  },
}));
