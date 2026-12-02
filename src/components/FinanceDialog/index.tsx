import type { ReactElement, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { makeStyles, useTheme } from '@/theme';

export interface FinanceDialogProps {
  readonly visible: boolean;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly saveLabel?: string | undefined;
  readonly saveDisabled?: boolean | undefined;
  readonly onSave?: (() => void) | undefined;
  readonly onClose: () => void;
  readonly error?: string | null | undefined;
  readonly footer?: ReactNode | undefined;
  readonly closeLabel?: string | undefined;
  readonly accessibilityLabel?: string | undefined;
  readonly children: ReactNode;
}

/**
 * Centered dialog modal container for Finance editing and calendar flows.
 * Renders a fade-animated dimmed backdrop (tap outside to close), keyboard avoidance,
 * and a bounded ScrollView inside a rounded surface card.
 */
export function FinanceDialog({
  visible,
  title,
  subtitle,
  saveLabel = 'Save',
  saveDisabled = false,
  onSave,
  onClose,
  error,
  footer,
  closeLabel = 'Close dialog',
  accessibilityLabel,
  children,
}: FinanceDialogProps): ReactElement {
  const { height: screenHeight } = useWindowDimensions();
  const { theme } = useTheme();
  const styles = useStyles();
  const cardMaxHeight = Math.round(screenHeight * theme.sizes.dialogMaxHeightRatio);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss dialog"
          onPress={onClose}
          style={styles.backdrop}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboard}
          pointerEvents="box-none"
        >
          <View
            accessibilityLabel={accessibilityLabel ?? title}
            style={[styles.card, { maxHeight: cardMaxHeight }]}
          >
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
                accessibilityLabel={closeLabel}
                onPress={onClose}
                hitSlop={styles.hitSlop}
                style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
              >
                <Icon name="x" size={20} tone="muted" />
              </Pressable>
            </View>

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
              {onSave !== undefined ? (
                <Button label={saveLabel} disabled={saveDisabled} onPress={onSave} />
              ) : null}
              {footer}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((theme) => ({
  overlay: {
    flex: theme.sizes.flexUnit,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.lg,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: theme.colors.overlay,
  },
  keyboard: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: theme.sizes.dialogMaxWidth,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.md,
    overflow: 'hidden',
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
    padding: theme.sizes.iconButtonPadding,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  scroll: {
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xs,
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
