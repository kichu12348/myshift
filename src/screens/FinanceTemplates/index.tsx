import { useState, type ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Icon, Text } from '@/components';
import { ROOT_ROUTES } from '@/constants/routes';
import type { FinanceCheckTemplate, FinanceTemplateItem } from '@/domain';
import type { RootStackScreenProps } from '@/navigation/types';
import { haptics } from '@/services';
import { selectCheckTemplates, selectTemplateItems, useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';
import { CheckTemplateEditorModal } from './components/CheckTemplateEditorModal';
import { TemplateCard } from './components/TemplateCard';
import { TemplateItemEditorModal } from './components/TemplateItemEditorModal';

type TemplateSheetState =
  { readonly mode: 'add' } | { readonly mode: 'edit'; readonly template: FinanceCheckTemplate };

type TemplateItemSheetState =
  | { readonly mode: 'add'; readonly templateId: string }
  | { readonly mode: 'edit'; readonly templateId: string; readonly item: FinanceTemplateItem };

/**
 * Unlimited custom check templates manager where users create/edit/delete templates
 * and their default bill/allocation lists.
 */
export function FinanceTemplatesScreen({
  navigation,
}: RootStackScreenProps<typeof ROOT_ROUTES.FINANCE_TEMPLATES>): ReactElement {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const checkTemplates = useFinanceStore(selectCheckTemplates);
  const templateItems = useFinanceStore(selectTemplateItems);

  const [templateSheet, setTemplateSheet] = useState<TemplateSheetState | null>(null);
  const [itemSheet, setItemSheet] = useState<TemplateItemSheetState | null>(null);

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => navigation.goBack()}
            hitSlop={styles.hitSlop}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Icon name="chevron-left" size={24} tone="text" />
          </Pressable>
          <Text variant="title" weight="semibold">
            Check Templates
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New template"
          onPress={() => {
            haptics.selection();
            setTemplateSheet({ mode: 'add' });
          }}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.addPill, pressed && styles.pressed]}
        >
          <Icon name="plus" size={16} tone="accent" />
          <Text variant="bodySmall" weight="semibold" tone="accent">
            New Template
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {checkTemplates.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text variant="bodySmall" tone="muted">
              No custom check templates yet.
            </Text>
            <Button label="Create Template" onPress={() => setTemplateSheet({ mode: 'add' })} />
          </Card>
        ) : (
          checkTemplates.map((template) => {
            const items = templateItems
              .filter((item) => item.templateId === template.id)
              .sort((a, b) => a.sortOrder - b.sortOrder);
            return (
              <TemplateCard
                key={template.id}
                template={template}
                items={items}
                onEditTemplate={(tpl) => setTemplateSheet({ mode: 'edit', template: tpl })}
                onAddItem={(tpl) => setItemSheet({ mode: 'add', templateId: tpl.id })}
                onEditItem={(tpl, item) => setItemSheet({ mode: 'edit', templateId: tpl.id, item })}
              />
            );
          })
        )}
      </ScrollView>

      {templateSheet !== null ? (
        <CheckTemplateEditorModal
          template={templateSheet.mode === 'edit' ? templateSheet.template : null}
          onClose={() => setTemplateSheet(null)}
        />
      ) : null}

      {itemSheet !== null ? (
        <TemplateItemEditorModal
          templateId={itemSheet.templateId}
          item={itemSheet.mode === 'edit' ? itemSheet.item : null}
          onClose={() => setItemSheet(null)}
        />
      ) : null}
    </View>
  );
}

export default FinanceTemplatesScreen;

const useStyles = makeStyles((theme) => ({
  root: {
    flex: theme.sizes.flexUnit,
    backgroundColor: theme.colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  topBarLeft: {
    flex: theme.sizes.flexUnit,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingLeft: theme.spacing.md,
  },

  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.sizes.pillPaddingVertical,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xxxl,
    gap: theme.spacing.md,
  },
  emptyCard: {
    gap: theme.spacing.md,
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
