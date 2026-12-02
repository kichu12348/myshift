import type { ReactElement, ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import { Text } from '@/components/Text';
import { makeStyles, useTheme } from '@/theme';

export interface FinanceFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  readonly placeholder?: string | undefined;
  readonly numeric?: boolean | undefined;
  readonly prefix?: string | undefined;
  readonly trailing?: ReactNode | undefined;
  readonly accessibilityLabel?: string | undefined;
  readonly autoFocus?: boolean | undefined;
}

/**
 * Padding-driven text input field for Finance sheets.
 * Scales smoothly with system font size without fixed height or width constraints.
 */
export function FinanceField({
  label,
  value,
  onChangeText,
  placeholder,
  numeric = false,
  prefix,
  trailing,
  accessibilityLabel,
  autoFocus = false,
}: FinanceFieldProps): ReactElement {
  const { theme } = useTheme();
  const styles = useStyles();

  return (
    <View style={styles.field}>
      <Text variant="bodySmall" weight="semibold">
        {label}
      </Text>
      <View style={styles.inputRow}>
        <View style={styles.box}>
          {prefix !== undefined ? (
            <Text variant="body" weight="semibold" tone="muted">
              {prefix}
            </Text>
          ) : null}
          <TextInput
            accessibilityLabel={accessibilityLabel ?? label}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={theme.colors.textMuted}
            keyboardType={numeric ? 'decimal-pad' : 'default'}
            autoFocus={autoFocus}
            style={[styles.input, numeric && styles.tabular]}
          />
        </View>
        {trailing}
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  field: {
    gap: theme.spacing.sm,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  box: {
    flex: theme.sizes.flexUnit,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  input: {
    flex: theme.sizes.flexUnit,
    paddingVertical: 0,
    color: theme.colors.text,
    fontSize: theme.typography.size.body,
  },
  tabular: {
    fontVariant: theme.typography.fontVariant.tabularNums,
  },
}));
