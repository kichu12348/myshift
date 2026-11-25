import type { ReactElement } from 'react';
import { TextInput, View } from 'react-native';
import { Text } from '@/components';
import { makeStyles } from '@/theme';
interface Props {
  label: string;
  accessibilityLabel?: string;
  value: string;
  onChange: (s: string) => void;
}
export function FinanceNumberField({
  label,
  accessibilityLabel,
  value,
  onChange,
}: Props): ReactElement {
  const styles = useStyles();
  return (
    <View style={styles.field}>
      <Text variant="bodySmall" weight="semibold">
        {label}
      </Text>
      <TextInput
        style={styles.input}
        accessibilityLabel={accessibilityLabel ?? label}
        keyboardType="decimal-pad"
        value={value}
        onChangeText={onChange}
      />
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  field: { flexGrow: 1, flexBasis: theme.sizes.customBreakInputWidth, gap: theme.spacing.xs },
  input: {
    minHeight: theme.sizes.touchTarget,
    color: theme.colors.text,
    backgroundColor: theme.colors.surfaceRaised,
    borderColor: theme.colors.border,
    borderWidth: theme.sizes.hairline,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    fontSize: theme.typography.size.body,
    fontVariant: theme.typography.fontVariant.tabularNums,
  },
}));
