import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { AllocationRow } from '../AllocationRow';
import type { MonthlyFinanceEntry, WaterfallItem, PaycheckIndex } from '@/domain';

import { makeStyles } from '@/theme';
import { formatCurrency } from '../../types';

export interface WaterfallExpenseListProps {
  readonly showSlots?: boolean;
  readonly items: ReadonlyArray<WaterfallItem & { paycheckIndex?: PaycheckIndex }>;
  readonly unallocated: number;
  readonly onTogglePaid?: ((id: string) => void) | undefined;
  readonly onAddItem?: (() => void) | undefined;
  readonly onCopyStructure?: (() => void) | undefined;
  readonly onPressItem?: ((item: MonthlyFinanceEntry, index?: PaycheckIndex) => void) | undefined;
}

export function WaterfallExpenseList({
  items,
  showSlots = false,
  unallocated,
  onTogglePaid,
  onAddItem,
  onCopyStructure,
  onPressItem,
}: WaterfallExpenseListProps): ReactElement {
  const styles = useStyles();

  const formattedUnallocated = formatCurrency(unallocated);
  const isOverdrawn = unallocated < 0;

  return (
    <View style={styles.container}>
      {/* Section Header Row */}
      <View style={styles.sectionHeaderRow}>
        <View style={styles.headerTitles}>
          <Text variant="title" weight="semibold">
            Plan for this month
          </Text>
          <Text variant="caption" tone="muted">
            Deductions and allocations from your pay.
          </Text>
        </View>

        <View style={styles.headerRightActions}>
          {onCopyStructure !== undefined ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy budget structure"
              onPress={onCopyStructure}
              style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
              hitSlop={styles.hitSlop}
            >
              <Icon name="copy" size={16} tone="muted" />
            </Pressable>
          ) : null}

          {onAddItem !== undefined ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add allocation"
              onPress={onAddItem}
              style={({ pressed }) => [styles.addPill, pressed && styles.pressed]}
              hitSlop={styles.hitSlop}
            >
              <Icon name="plus" size={16} tone="primary" />
              <Text variant="bodySmall" weight="semibold">
                Add
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Grouped Allocations Card */}
      {items.length === 0 ? (
        <View style={styles.emptyCard}>
          <Icon name="layers" size={24} tone="muted" />
          <Text variant="caption" tone="muted">
            No deductions or allocations added for this month.
          </Text>
        </View>
      ) : (
        <View style={styles.allocationsCard}>
          {items.map((step, index) => {
            return (
              <View key={step.entry.id + ':' + (step.paycheckIndex ?? 1)}>
                {index > 0 && <View style={styles.divider} />}
                <AllocationRow
                  step={step}
                  showSlots={showSlots}
                  onTogglePaid={onTogglePaid}
                  onPressItem={onPressItem}
                />
              </View>
            );
          })}
        </View>
      )}

      {/* Standalone Unallocated Card Directly Below */}
      <View style={styles.unallocatedCard}>
        <Icon name="layers" size={20} tone="muted" />
        <View style={styles.unallocatedCenter}>
          <Text variant="body" weight="semibold">
            Unallocated
          </Text>
          <Text variant="caption" tone="muted">
            Left to assign
          </Text>
        </View>
        <Text
          variant="title"
          weight="semibold"
          tone={isOverdrawn ? 'danger' : undefined}
          style={!isOverdrawn ? styles.unallocatedSuccess : undefined}
          tabularNums
        >
          {formattedUnallocated}
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { gap: theme.spacing.md },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitles: { gap: theme.spacing.xs, flex: 1 },
  headerRightActions: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  copyButton: {
    minHeight: theme.sizes.touchTarget,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPill: {
    minHeight: theme.sizes.touchTarget,
    backgroundColor: theme.colors.surfaceRaised,
    borderRadius: theme.radius.md,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  allocationsCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  divider: {
    height: theme.sizes.hairline,
    backgroundColor: theme.colors.border,
    marginHorizontal: theme.spacing.md,
  },
  unallocatedCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  unallocatedCenter: { flex: 1, gap: theme.spacing.xs },
  unallocatedSuccess: { color: theme.colors.success },
  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
  pressed: { opacity: 0.7 },
  hitSlop: {
    top: theme.spacing.sm,
    bottom: theme.spacing.sm,
    left: theme.spacing.sm,
    right: theme.spacing.sm,
  },
}));
