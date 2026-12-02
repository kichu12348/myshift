import { useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Card, FinanceDialog, FinanceField, Text } from '@/components';
import { parseAmount, type CheckShiftIncome, type FinanceCheck } from '@/domain';
import { useFinanceAction } from '@/hooks';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';
import { formatCurrency, formatMonthDayRange } from '@/utils';

export interface EditCheckIncomeModalProps {
  readonly check: FinanceCheck;
  readonly income: CheckShiftIncome;
  readonly onClose: () => void;
}

type IncomeMode = 'auto' | 'manual';

/**
 * Centered dialog toggling check income between live shift earnings (From Shifts)
 * and Manual override.
 */
export function EditCheckIncomeModal({
  check,
  income,
  onClose,
}: EditCheckIncomeModalProps): ReactElement {
  const styles = useStyles();
  const action = useFinanceAction();
  const [mode, setMode] = useState<IncomeMode>(income.isManualOverride ? 'manual' : 'auto');
  const [manualText, setManualText] = useState(
    String(check.manualAmountOverride ?? income.autoShiftIncome),
  );

  const parsedManual = parseAmount(manualText);
  const canSave = mode === 'auto' || parsedManual !== null;
  const rangeLabel = formatMonthDayRange(check.startDate, check.endDate);
  const shiftSummary = `${income.shiftCount} ${income.shiftCount === 1 ? 'shift' : 'shifts'} (${income.totalHours}h)`;

  const handleSave = (): void => {
    const nextOverride = mode === 'auto' ? null : parsedManual;
    if (mode === 'manual' && nextOverride === null) {
      return;
    }
    void action.run(async () => {
      await useFinanceStore.getState().updateCheckIncomeOverride(check.id, nextOverride);
      haptics.success();
    }, onClose);
  };

  return (
    <FinanceDialog
      visible
      title="Check Income"
      subtitle={`${check.name} \u00b7 ${rangeLabel}`}
      saveDisabled={!canSave || action.busy}
      onSave={handleSave}
      onClose={onClose}
      error={action.error}
    >
      <View
        style={styles.modeTrack}
        accessibilityRole="radiogroup"
        accessibilityLabel="Income source"
      >
        {(['auto', 'manual'] as const).map((option) => {
          const isSelected = mode === option;
          const label = option === 'auto' ? 'From Shifts' : 'Manual';
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                haptics.selection();
                setMode(option);
              }}
              hitSlop={styles.hitSlop}
              style={[styles.modePill, isSelected && styles.modePillSelected]}
            >
              <Text variant="bodySmall" weight="semibold" tone={isSelected ? 'onAccent' : 'muted'}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {mode === 'auto' ? (
        <Card style={styles.autoCard}>
          <Text variant="caption" tone="muted">
            Auto from Shifts
          </Text>
          <Text variant="title" weight="semibold" tabularNums>
            {formatCurrency(income.autoShiftIncome)}
          </Text>
          <Text variant="caption" tone="muted" tabularNums>
            {`${shiftSummary} \u00b7 ${rangeLabel}`}
          </Text>
        </Card>
      ) : (
        <FinanceField
          label="Manual Amount"
          accessibilityLabel="Manual check amount"
          numeric
          prefix="$"
          value={manualText}
          onChangeText={setManualText}
          placeholder="0.00"
          autoFocus
        />
      )}
    </FinanceDialog>
  );
}

const useStyles = makeStyles((theme) => ({
  modeTrack: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  modePill: {
    flex: theme.sizes.flexUnit,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
  },
  modePillSelected: {
    backgroundColor: theme.colors.accent,
  },
  autoCard: {
    gap: theme.spacing.xs,
  },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
}));
