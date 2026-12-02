import type { ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import {
  Button,
  CheckColorPicker,
  FinanceField,
  Text,
  TextButton,
  resolveFinanceColor,
} from '@/components';
import type { FinanceCheckTemplate, LocalDate } from '@/domain';
import { makeStyles, useTheme } from '@/theme';
import { formatMonthDayRange } from '@/utils';

export interface CheckFormSectionProps {
  readonly isEditing: boolean;
  readonly name: string;
  readonly onChangeName: (name: string) => void;
  readonly color: string;
  readonly onChangeColor: (color: string) => void;
  readonly templateId: string | null;
  readonly checkTemplates: readonly FinanceCheckTemplate[];
  readonly onSelectTemplate: (template: FinanceCheckTemplate | null) => void;
  readonly startDate: LocalDate;
  readonly endDate: LocalDate;
  readonly selectionStep: 'start' | 'end';
  readonly busy: boolean;
  readonly confirmDelete: boolean;
  readonly onChangeStart: () => void;
  readonly onFocusRange: () => void;
  readonly onDelete: () => void;
  readonly onCancel: () => void;
}

interface TemplateChipButtonProps {
  readonly label: string;
  readonly a11yLabel: string;
  readonly dotColor?: string | undefined;
  readonly selected: boolean;
  readonly onPress: () => void;
}

function TemplateChipButton({
  label,
  a11yLabel,
  dotColor,
  selected,
  onPress,
}: TemplateChipButtonProps): ReactElement {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={styles.hitSlop}
      style={({ pressed }) => [
        styles.chip,
        selected &&
          (dotColor
            ? {
                backgroundColor: `${dotColor}33`,
                borderColor: dotColor,
              }
            : styles.chipSelected),
        pressed && styles.pressed,
      ]}
    >
      {dotColor !== undefined ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      <Text
        variant="bodySmall"
        weight={selected ? 'semibold' : 'regular'}
        tone={selected ? 'accent' : 'text'}
        style={{
          color: selected ? (dotColor ? dotColor : styles.textSelected.color) : styles.text.color,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Form inside CheckCalendarModal for naming, single-row swatch coloring,
 * horizontal scrolling templates, and Check Dates summary controls.
 */
export function CheckFormSection(props: CheckFormSectionProps): ReactElement {
  const {
    isEditing,
    name,
    onChangeName,
    color,
    onChangeColor,
    templateId,
    checkTemplates,
    onSelectTemplate,
    startDate,
    endDate,
    selectionStep,
    busy,
    confirmDelete,
    onChangeStart,
    onFocusRange,
    onDelete,
    onCancel,
  } = props;
  const { theme } = useTheme();
  const styles = useStyles();
  const hint = selectionStep === 'start' ? 'Tap start date' : 'Tap end date';
  const rangeSummary = `${formatMonthDayRange(startDate, endDate)} \u00b7 ${hint}`;

  return (
    <View style={styles.form}>
      <View style={styles.rangeBox}>
        <View style={styles.rangeTop}>
          <Text variant="body" tone="muted">
            Check Dates
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change start date"
            onPress={onChangeStart}
            hitSlop={styles.hitSlop}
            style={({ pressed }) => [
              styles.changeStartPill,
              selectionStep === 'start' && styles.chipSelected,
              pressed && styles.pressed,
            ]}
          >
            <Text variant="bodySmall" weight="semibold" tone="accent">
              {selectionStep === 'start' ? 'Picking start...' : 'Change start'}
            </Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Jump to ${rangeSummary}`}
          onPress={onFocusRange}
          hitSlop={styles.hitSlop}
        >
          <Text variant="body" weight="semibold" tabularNums>
            {rangeSummary}
          </Text>
        </Pressable>
      </View>

      {!isEditing && checkTemplates.length > 0 ? (
        <View style={styles.fieldGroup}>
          <Text variant="bodySmall" weight="semibold">
            Template (Optional)
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <TemplateChipButton
              label="Blank"
              a11yLabel="Template Blank"
              selected={templateId === null}
              onPress={() => onSelectTemplate(null)}
            />
            {checkTemplates.map((template) => (
              <TemplateChipButton
                key={template.id}
                label={template.name}
                a11yLabel={`Template ${template.name}`}
                dotColor={resolveFinanceColor(template.color, theme)}
                selected={template.id === templateId}
                onPress={() => onSelectTemplate(template)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <FinanceField
        label="Check Name"
        accessibilityLabel="Check name"
        value={name}
        onChangeText={onChangeName}
        placeholder="e.g. Paycheck 1"
      />
      <CheckColorPicker color={color} onSelectColor={onChangeColor} />
      {isEditing ? (
        <Button
          label={confirmDelete ? 'Confirm Delete Check' : 'Delete Check'}
          variant="danger"
          disabled={busy}
          onPress={onDelete}
        />
      ) : null}
      <View style={styles.cancelRow}>
        <TextButton label="Cancel" onPress={onCancel} disabled={busy} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  form: { gap: theme.spacing.lg },
  rangeBox: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    gap: theme.spacing.sm,
  },
  rangeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  changeStartPill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.sizes.pillPaddingVertical,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  fieldGroup: { gap: theme.spacing.sm },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.sizes.pillPaddingVertical,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  chipSelected: { borderColor: theme.colors.accent, backgroundColor: theme.colors.accentSoft },
  dot: {
    width: theme.sizes.templateDot,
    height: theme.sizes.templateDot,
    borderRadius: theme.radius.full,
  },
  cancelRow: { alignItems: 'center' },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
  textSelected: {
    color: theme.colors.accent,
  },
  text: {
    color: theme.colors.text,
  },
  pressed: { opacity: 0.7 },
}));
