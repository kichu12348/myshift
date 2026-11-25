import type { ReactElement, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Button, IconButton, Sheet, Text } from '@/components';
import { makeStyles } from '@/theme';
interface Props {
  readonly title: string;
  readonly subtitle: string;
  readonly children: ReactNode;
  readonly onClose: () => void;
  readonly saveLabel: string;
  readonly onSave: () => void;
  readonly disabled?: boolean;
  readonly footer?: ReactNode;
  readonly error?: string | null;
}
export function FinanceSheet({
  title,
  subtitle,
  children,
  onClose,
  saveLabel,
  onSave,
  disabled = false,
  footer,
  error,
}: Props): ReactElement {
  const styles = useStyles();
  return (
    <Sheet visible onClose={onClose} showHandle>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text variant="title" weight="semibold">
            {title}
          </Text>
          <IconButton iconName="x" accessibilityLabel="Close" onPress={onClose} />
        </View>
        <Text variant="bodySmall" tone="muted" style={styles.subtitle}>
          {subtitle}
        </Text>
        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
            {error && (
              <Text tone="danger" variant="bodySmall">
                {error}
              </Text>
            )}
            <Button label={saveLabel} disabled={disabled} onPress={onSave} />
            {footer}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Sheet>
  );
}
const useStyles = makeStyles((theme) => ({
  content: {
    flex: 1,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  subtitle: { marginTop: -theme.spacing.sm },
  keyboard: { flex: 1 },
  scroll: { gap: theme.spacing.lg, paddingBottom: theme.spacing.xl },
}));
