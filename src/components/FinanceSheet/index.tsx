import type { ReactElement, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { makeStyles } from '@/theme';

export interface FinanceSheetProps {
  readonly visible: boolean;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly saveLabel?: string | undefined;
  readonly saveDisabled?: boolean | undefined;
  readonly onSave: () => void;
  readonly onClose: () => void;
  readonly error?: string | null | undefined;
  readonly footer?: ReactNode | undefined;
  readonly expandable?: boolean | undefined;
  readonly accessibilityLabel?: string | undefined;
  readonly children: ReactNode;
}

/**
 * Shared modal bottom sheet wrapper for Finance editing flows.
 * Uses padding-driven controls and keyboard-safe scrolling.
 */
export function FinanceSheet({
  visible,
  title,
  subtitle,
  saveLabel = 'Save',
  saveDisabled = false,
  onSave,
  onClose,
  error,
  footer,
  expandable = true,
  accessibilityLabel,
  children,
}: FinanceSheetProps): ReactElement {
  const styles = useStyles();

  return (
    <Sheet
      visible={visible}
      expandable={expandable}
      onClose={onClose}
      showHandle
      accessibilityLabel={accessibilityLabel ?? title}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.titleGroup}>
            <Text variant="title" weight="semibold">
              {title}
            </Text>
            {subtitle !== undefined ? (
              <Text variant="caption" tone="muted">
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close sheet"
            onPress={onClose}
            hitSlop={styles.hitSlop}
            style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
          >
            <Icon name="x" size={18} tone="muted" />
          </Pressable>
        </View>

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
            {error !== undefined && error !== null ? (
              <Text variant="bodySmall" tone="danger">
                {error}
              </Text>
            ) : null}
            <Button label={saveLabel} disabled={saveDisabled} onPress={onSave} />
            {footer}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((theme) => ({
  content: {
    flex: theme.sizes.flexUnit,
    paddingTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    gap: theme.spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  titleGroup: {
    flex: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
  closeButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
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
  keyboard: {
    flex: theme.sizes.flexUnit,
  },
  scroll: {
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
}));
