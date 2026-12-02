import type { ReactElement, ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { makeStyles } from '@/theme';

export interface FinanceModalProps {
  readonly visible: boolean;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly saveLabel?: string | undefined;
  readonly saveDisabled?: boolean | undefined;
  readonly onSave?: (() => void) | undefined;
  readonly onClose: () => void;
  readonly error?: string | null | undefined;
  readonly closeLabel?: string | undefined;
  readonly accessibilityLabel?: string | undefined;
  readonly children: ReactNode;
}

/**
 * Full-screen 3-zone modal container for data-heavy Finance forms:
 * 1) Pinned header with title and padding-sized close button
 * 2) Spacious ScrollView body inside KeyboardAvoidingView
 * 3) Optional pinned bottom footer with hairline border and full-width primary CTA
 */
export function FinanceModal({
  visible,
  title,
  subtitle,
  saveLabel = 'Save',
  saveDisabled = false,
  onSave,
  onClose,
  error,
  closeLabel = 'Close modal',
  accessibilityLabel,
  children,
}: FinanceModalProps): ReactElement {
  const insets = useSafeAreaInsets();
  const styles = useStyles();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        accessibilityLabel={accessibilityLabel ?? title}
        style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
      >
        <View style={styles.header}>
          <View style={styles.titleGroup}>
            <Text variant="title" weight="semibold" numberOfLines={1}>
              {title}
            </Text>
            {subtitle !== undefined ? (
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            onPress={onClose}
            hitSlop={styles.hitSlop}
            style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
          >
            <Icon name="x" size={24} tone="muted" />
          </Pressable>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboard}
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>

          {onSave !== undefined ? (
            <View style={styles.footer}>
              {error !== undefined && error !== null ? (
                <Text variant="bodySmall" tone="danger">
                  {error}
                </Text>
              ) : null}
              <Button label={saveLabel} disabled={saveDisabled} onPress={onSave} />
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((theme) => ({
  root: {
    flex: theme.sizes.flexUnit,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: theme.sizes.hairline,
    borderBottomColor: theme.colors.border,
  },
  titleGroup: {
    flex: theme.sizes.flexUnit,
    gap: theme.spacing.xs,
  },
  closeButton: {
    padding: theme.sizes.iconButtonPadding,
  },
  keyboard: {
    flex: theme.sizes.flexUnit,
  },
  scroll: {
    flex: theme.sizes.flexUnit,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    gap: theme.spacing.lg,
  },
  footer: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    gap: theme.spacing.sm,
    borderTopWidth: theme.sizes.hairline,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.background,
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
