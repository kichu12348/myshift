import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import { Card, FinanceModal, Text } from '@/components';
import {
  buildCheckChartDataset,
  type CheckShiftIncome,
  type CheckSummary,
  type FinanceCheck,
} from '@/domain';
import { haptics } from '@/services';
import { makeStyles } from '@/theme';
import { formatCurrency, formatMonthDayRange } from '@/utils';
import { CheckChartBreakdown } from '../CheckChartBreakdown';
import { CheckChartVisualCard, type CheckChartMode } from '../CheckChartVisualCard';

export interface CheckChartModalProps {
  readonly check: FinanceCheck;
  readonly income: CheckShiftIncome;
  readonly summary: CheckSummary;
  readonly onClose: () => void;
}

const CHART_MODES: readonly { readonly value: CheckChartMode; readonly label: string }[] = [
  { value: 'pie', label: 'Pie' },
  { value: 'bar', label: 'Bars' },
];

/**
 * Full-screen interactive analytics modal for a single paycheck,
 * supporting Donut/Pie & Bar views synced with clickable breakdown rows.
 */
export function CheckChartModal({
  check,
  income,
  summary,
  onClose,
}: CheckChartModalProps): ReactElement {
  const styles = useStyles();
  const [chartMode, setChartMode] = useState<CheckChartMode>('pie');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      sub.remove();
    };
  }, []);

  const dataset = useMemo(() => buildCheckChartDataset(summary), [summary]);
  const selectedEntry = useMemo(
    () => dataset.entries.find((entry) => entry.id === selectedId) ?? null,
    [dataset.entries, selectedId],
  );

  const handleToggleEntry = (id: string): void => {
    haptics.selection();
    setSelectedId((curr) => (curr === id ? null : id));
  };

  const subtitle = `${formatMonthDayRange(check.startDate, check.endDate)} \u00b7 ${formatCurrency(income.effectiveIncome)}`;

  return (
    <FinanceModal
      visible
      title={`${check.name} Breakdown`}
      subtitle={subtitle}
      closeLabel="Close charts"
      onClose={onClose}
    >
      <View style={styles.modeTrack} accessibilityRole="radiogroup" accessibilityLabel="Chart type">
        {CHART_MODES.map((option) => {
          const isSelected = option.value === chartMode;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                if (option.value !== chartMode) {
                  haptics.selection();
                  setChartMode(option.value);
                }
              }}
              hitSlop={styles.hitSlop}
              style={[styles.modePill, isSelected && styles.modePillSelected]}
            >
              <Text variant="bodySmall" weight="semibold" tone={isSelected ? 'onAccent' : 'muted'}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {dataset.entries.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text variant="bodySmall" tone="muted">
            No positive income or bills to chart for this check yet.
          </Text>
        </Card>
      ) : (
        <>
          <CheckChartVisualCard
            mode={chartMode}
            dataset={dataset}
            selectedId={selectedId}
            selectedEntry={selectedEntry}
            reduceMotion={reduceMotion}
            onSelectEntry={handleToggleEntry}
          />
          <CheckChartBreakdown
            dataset={dataset}
            selectedId={selectedId}
            selectedEntry={selectedEntry}
            onToggleEntry={handleToggleEntry}
          />
        </>
      )}
    </FinanceModal>
  );
}

const useStyles = makeStyles((theme) => ({
  modeTrack: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    borderRadius: theme.radius.md,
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
    borderRadius: theme.radius.sm,
  },
  modePillSelected: { backgroundColor: theme.colors.accent },
  emptyCard: { alignItems: 'center' },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
}));
