import type { ReactElement } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ROOT_ROUTES } from '@/constants/routes';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { Text } from '@/components/Text';
import { FinanceAmountField } from '@/components/FinanceAmountField';
import { FinanceAppearancePicker } from '@/components/FinanceAppearancePicker';
import { FinanceIdentityField } from '@/components/FinanceIdentityField';
import { FinanceSegments } from '@/components/FinanceSegments';
import { FinanceTypePicker } from '@/components/FinanceTypePicker';
import type { PaycheckSlot } from '@/domain';
import type { RootStackScreenProps } from '@/navigation/types';
import { selectFinanceTemplates, useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';
import { FinanceTemplateDeleteCard } from './components/FinanceTemplateDeleteCard';
import { FinanceTemplateLivePreview } from './components/FinanceTemplateLivePreview';
import { useFinanceTemplateEditor } from './hooks/useFinanceTemplateEditor';

export function FinanceTemplateEditorScreen({
  navigation,
  route,
}: RootStackScreenProps<typeof ROOT_ROUTES.FINANCE_TEMPLATE_EDITOR>): ReactElement {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const templateId = route.params?.templateId;
  const isEditing = templateId !== undefined;
  const existing = useFinanceStore(selectFinanceTemplates).find((t) => t.id === templateId);
  const editor = useFinanceTemplateEditor(existing);

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.topBar}>
        <IconButton
          iconName="chevron-left"
          accessibilityLabel="Back"
          onPress={() => navigation.goBack()}
        />
        <Text variant="title" weight="semibold">
          {isEditing ? 'Edit Template' : 'New Template'}
        </Text>
        <View style={styles.topBarSpacer} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <FinanceTemplateLivePreview
            name={editor.name}
            category={editor.category}
            valueMode={editor.valueMode}
            value={editor.parsedValue}
            icon={editor.icon}
            color={editor.color}
          />
          <FinanceTypePicker
            category={editor.category}
            onChangeCategory={editor.handleCategoryChange}
          />
          {editor.showPaycheckPicker && (
            <FinanceSegments<PaycheckSlot>
              label="Default Paycheck"
              showLabel
              value={editor.paycheckSlot}
              onChange={editor.setPaycheckSlot}
              options={[
                { value: 0, label: 'Every' },
                { value: 1, label: 'Paycheck 1' },
                { value: 2, label: 'Paycheck 2' },
                ...(editor.paycheckSlot === 3
                  ? [{ value: 3 as const, label: 'Paycheck 3' }]
                  : []),
              ]}
            />
          )}
          <FinanceIdentityField
            name={editor.name}
            onChangeName={(val) => {
              editor.setName(val);
              if (editor.errors.name) editor.clearError('name');
            }}
            icon={editor.icon}
            error={editor.errors.name}
          />
          <FinanceAmountField
            valueMode={editor.valueMode}
            onChangeValueMode={editor.setValueMode}
            value={editor.value}
            onChangeValue={(val) => {
              editor.setValue(val);
              if (editor.errors.amount) editor.clearError('amount');
            }}
            error={editor.errors.amount}
          />
          <FinanceAppearancePicker
            color={editor.color}
            onChangeColor={editor.setColor}
            icon={editor.icon}
            onChangeIcon={editor.setIcon}
          />
          <View style={styles.actionsContainer}>
            <Button
              label={isEditing ? 'Save Template' : 'Create Template'}
              variant="primary"
              disabled={editor.isSubmitting}
              onPress={() => void editor.handleSave(() => navigation.goBack())}
            />
            {isEditing ? (
              <FinanceTemplateDeleteCard
                onDelete={() => void editor.handleDelete(() => navigation.goBack())}
                isDeleting={editor.isSubmitting}
              />
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export default FinanceTemplateEditorScreen;

const useStyles = makeStyles((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  topBarSpacer: { width: theme.sizes.touchTarget },
  flex: { flex: 1 },
  scrollContent: { padding: theme.spacing.md, gap: theme.spacing.lg },
  actionsContainer: { marginTop: theme.spacing.xs, gap: theme.spacing.md },
}));
