import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Card, Icon, Text } from '@/components';
import type { PaycheckItem, PaycheckSummary } from '@/domain';
import { makeStyles } from '@/theme';
import { formatCurrency } from '@/utils';
import { PaycheckItemRow } from '../PaycheckItemRow';

export interface PaycheckItemsListProps {
  readonly summary: PaycheckSummary;
  readonly onAdd: () => void;
  readonly onEdit: (item: PaycheckItem) => void;
  readonly onTogglePaid: (id: string) => void;
}

/**
 * Bills & Plan section containing the + Add header button, grouped bill rows card,
 * and bottom standalone Remaining summary card.
 */
export function PaycheckItemsList({
  summary,
  onAdd,
  onEdit,
  onTogglePaid,
}: PaycheckItemsListProps): ReactElement {
  const styles = useStyles();
  const remainingTone = summary.remainingBalance < 0 ? 'danger' : 'success';

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text variant="title" weight="semibold">
            Bills &amp; Plan
          </Text>
          <Text variant="caption" tone="muted">
            Tap circle to mark paid
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add bill"
          onPress={onAdd}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.addPill, pressed && styles.pressed]}
        >
          <Icon name="plus" size={16} tone="accent" />
          <Text variant="bodySmall" weight="semibold" tone="accent">
            Add
          </Text>
        </Pressable>
      </View>

      <View style={styles.listCard}>
        {summary.items.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text variant="bodySmall" tone="muted">
              No bills on this paycheck yet.
            </Text>
          </View>
        ) : (
          summary.items.map((summaryItem, index) => (
            <View key={summaryItem.item.id}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <PaycheckItemRow
                summaryItem={summaryItem}
                onTogglePaid={() => onTogglePaid(summaryItem.item.id)}
                onEdit={() => onEdit(summaryItem.item)}
              />
            </View>
          ))
        )}
      </View>

      <Card style={styles.remainingCard}>
        <View style={styles.remainingLabels}>
          <Text variant="body" weight="semibold">
            Remaining
          </Text>
          <Text variant="caption" tone="muted">
            After all bills
          </Text>
        </View>
        <Text variant="title" weight="semibold" tone={remainingTone} tabularNums>
          {formatCurrency(summary.remainingBalance)}
        </Text>
      </Card>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  section: {
    gap: theme.spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  headerText: {
    flex: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  listCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  divider: {
    height: theme.sizes.hairline,
    backgroundColor: theme.colors.border,
    marginHorizontal: theme.spacing.md,
  },
  emptyBox: {
    padding: theme.spacing.lg,
  },
  remainingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  remainingLabels: {
    gap: theme.spacing.xs,
  },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
}));
