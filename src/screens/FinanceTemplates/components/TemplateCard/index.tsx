import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text, resolveFinanceColor } from '@/components';
import { resolveFinanceIcon } from '@/constants';
import { toCents, type FinanceCheckTemplate, type FinanceTemplateItem } from '@/domain';
import { haptics } from '@/services';
import { makeStyles, useTheme } from '@/theme';
import { formatCurrency } from '@/utils';

export interface TemplateCardProps {
  readonly template: FinanceCheckTemplate;
  readonly items: readonly FinanceTemplateItem[];
  readonly onEditTemplate: (template: FinanceCheckTemplate) => void;
  readonly onAddItem: (template: FinanceCheckTemplate) => void;
  readonly onEditItem: (template: FinanceCheckTemplate, item: FinanceTemplateItem) => void;
}

function formatScheduleHint(template: FinanceCheckTemplate): string {
  if (template.defaultStartDay !== null && template.defaultEndDay !== null) {
    return `Days ${template.defaultStartDay}\u2013${template.defaultEndDay}`;
  }
  if (template.defaultDurationDays !== null) {
    return `${template.defaultDurationDays} days`;
  }
  return 'Custom dates';
}

/**
 * Displays one custom check template and its recurring bill/allocation items.
 */
export function TemplateCard({
  template,
  items,
  onEditTemplate,
  onAddItem,
  onEditItem,
}: TemplateCardProps): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();
  const dotColor = resolveFinanceColor(template.color, theme);

  const fixedCents = items
    .filter((i) => i.valueMode === 'fixed')
    .reduce((sum, i) => sum + toCents(i.value), 0);
  const pctCount = items.filter((i) => i.valueMode === 'percentage').length;
  const fixedSummary = formatCurrency(fixedCents / 100);
  const metaText = `${formatScheduleHint(template)} \u00b7 ${items.length} ${items.length === 1 ? 'item' : 'items'}${fixedCents > 0 ? ` \u00b7 ${fixedSummary}` : ''}${pctCount > 0 ? ` (+${pctCount}%)` : ''}`;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit template ${template.name}`}
          onPress={() => {
            haptics.selection();
            onEditTemplate(template);
          }}
          style={({ pressed }) => [styles.headerMain, pressed && styles.pressed]}
        >
          <View style={[styles.dot, { backgroundColor: dotColor }]} />
          <View style={styles.headerText}>
            <Text variant="body" weight="semibold" numberOfLines={1}>
              {template.name}
            </Text>
            <Text variant="caption" tone="muted" tabularNums>
              {metaText}
            </Text>
          </View>
          <Icon name="edit-2" size={16} tone="muted" />
        </Pressable>
      </View>

      {items.map((item, index) => {
        const itemColor = resolveFinanceColor(item.color, theme);
        const amountText =
          item.valueMode === 'percentage' ? `${item.value}%` : formatCurrency(item.value);
        return (
          <View key={item.id}>
            <View style={styles.divider} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Edit ${item.name} in ${template.name}`}
              onPress={() => {
                haptics.selection();
                onEditItem(template, item);
              }}
              style={({ pressed }) => [styles.itemRow, pressed && styles.pressed]}
            >
              <Text
                variant="bodySmall"
                weight="semibold"
                tone="muted"
                style={styles.itemNumber}
                numberOfLines={1}
              >
                {index + 1}.
              </Text>
              <Icon name={resolveFinanceIcon(item.icon)} size={20} color={itemColor} />
              <Text variant="bodySmall" weight="semibold" style={styles.itemName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text variant="bodySmall" weight="semibold" tabularNums>
                {amountText}
              </Text>
              <Icon name="chevron-right" size={16} tone="muted" />
            </Pressable>
          </View>
        );
      })}

      <View style={styles.divider} />
      <View style={styles.footerRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add bill to ${template.name}`}
          onPress={() => {
            haptics.selection();
            onAddItem(template);
          }}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.addPill, pressed && styles.pressed]}
        >
          <Icon name="plus" size={16} tone="accent" />
          <Text variant="bodySmall" weight="semibold" tone="accent">
            Add Bill
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  headerRow: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  headerMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  dot: {
    width: theme.sizes.templateDot,
    height: theme.sizes.templateDot,
    borderRadius: theme.radius.full,
  },
  headerText: {
    flex: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
  divider: {
    height: theme.sizes.hairline,
    backgroundColor: theme.colors.border,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  itemName: {
    flex: theme.sizes.flexUnit,
  },
  footerRow: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    alignItems: 'flex-start',
  },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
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
  itemNumber: {
    minWidth: 20,
  },
}));
