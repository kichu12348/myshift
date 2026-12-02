import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Card, Icon, Text, resolveFinanceColor } from '@/components';
import { resolveFinanceIcon } from '@/constants';
import type { CheckChartDataset, CheckChartEntry } from '@/domain';
import { makeStyles, useTheme } from '@/theme';
import { formatCurrency } from '@/utils';

export interface CheckChartBreakdownProps {
  readonly dataset: CheckChartDataset;
  readonly selectedId: string | null;
  readonly selectedEntry: CheckChartEntry | null;
  readonly onToggleEntry: (id: string) => void;
}

function formatEntryStatus(entry: CheckChartEntry): string {
  if (entry.kind === 'remaining') {
    return 'Available';
  }
  return entry.isPaid ? 'Paid' : 'Upcoming';
}

/**
 * Interactive paycheck inspection card and clickable breakdown legend synced with chart selection.
 */
export function CheckChartBreakdown({
  dataset,
  selectedId,
  selectedEntry,
  onToggleEntry,
}: CheckChartBreakdownProps): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();

  return (
    <View style={styles.container}>
      <Card style={styles.inspectCard}>
        {selectedEntry !== null ? (
          <View style={styles.inspectRow}>
            <Icon
              name={resolveFinanceIcon(selectedEntry.icon)}
              size={20}
              color={resolveFinanceColor(selectedEntry.colorKey, theme)}
            />
            <View style={styles.inspectText}>
              <Text variant="body" weight="semibold" numberOfLines={1}>
                {selectedEntry.label}
              </Text>
              <Text variant="caption" tone="muted" tabularNums>
                {`${formatEntryStatus(selectedEntry)} \u00b7 ${selectedEntry.pctOfIncome ?? selectedEntry.sharePct}% of paycheck`}
              </Text>
            </View>
            <Text variant="body" weight="semibold" tabularNums>
              {formatCurrency(selectedEntry.amount)}
            </Text>
          </View>
        ) : (
          <View style={styles.totalsRow}>
            <View style={styles.totalCol}>
              <Text variant="caption" tone="muted">
                Allocated
              </Text>
              <Text variant="bodySmall" weight="semibold" tabularNums>
                {formatCurrency(dataset.totalAllocated)}
              </Text>
            </View>
            <View style={styles.totalCol}>
              <Text variant="caption" tone="muted">
                Paid
              </Text>
              <Text variant="bodySmall" weight="semibold" tabularNums>
                {formatCurrency(dataset.totalPaid)}
              </Text>
            </View>
            <View style={styles.totalCol}>
              <Text variant="caption" tone="muted">
                {dataset.isOverdrawn ? 'Overdrawn' : 'Left'}
              </Text>
              <Text
                variant="bodySmall"
                weight="semibold"
                tone={dataset.isOverdrawn ? 'danger' : 'success'}
                tabularNums
              >
                {formatCurrency(dataset.remainingBalance)}
              </Text>
            </View>
          </View>
        )}
      </Card>

      <View style={styles.listCard}>
        {dataset.entries.map((entry, index) => {
          const isSelected = entry.id === selectedId;
          const entryColor = resolveFinanceColor(entry.colorKey, theme);
          const pctText = `${entry.pctOfIncome ?? entry.sharePct}%`;
          return (
            <View key={entry.id}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Inspect ${entry.label}`}
                accessibilityState={{ selected: isSelected }}
                onPress={() => onToggleEntry(entry.id)}
                style={({ pressed }) => [
                  styles.legendRow,
                  isSelected && styles.legendRowSelected,
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.dot, { backgroundColor: entryColor }]} />
                <Icon name={resolveFinanceIcon(entry.icon)} size={18} color={entryColor} />
                <View style={styles.legendText}>
                  <Text variant="bodySmall" weight="semibold" numberOfLines={1}>
                    {entry.label}
                  </Text>
                  <Text variant="caption" tone="muted" tabularNums>
                    {`${formatEntryStatus(entry)} \u00b7 ${pctText}`}
                  </Text>
                </View>
                <Text variant="bodySmall" weight="semibold" tabularNums>
                  {formatCurrency(entry.amount)}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { gap: theme.spacing.lg },
  inspectCard: { paddingVertical: theme.spacing.md },
  inspectRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  inspectText: { flex: theme.sizes.flexUnit, gap: theme.spacing.xs },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.md },
  totalCol: { flex: theme.sizes.flexUnit, gap: theme.spacing.xs },
  listCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  divider: { height: theme.sizes.hairline, backgroundColor: theme.colors.border },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  legendRowSelected: { backgroundColor: theme.colors.accentSoft },
  dot: {
    width: theme.sizes.templateDot,
    height: theme.sizes.templateDot,
    borderRadius: theme.radius.full,
  },
  legendText: { flex: theme.sizes.flexUnit, gap: theme.spacing.xs },
  pressed: { opacity: 0.7 },
}));
