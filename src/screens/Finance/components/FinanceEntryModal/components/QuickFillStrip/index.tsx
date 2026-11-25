import type { ReactElement } from 'react';
import { Pressable, ScrollView } from 'react-native';
import { Text } from '@/components';
import type { FinanceTemplate } from '@/domain';
import { makeStyles } from '@/theme';

interface QuickFillStripProps {
  readonly templates: readonly FinanceTemplate[];
  readonly onSelect: (template: FinanceTemplate) => void;
}

export function QuickFillStrip({ templates, onSelect }: QuickFillStripProps): ReactElement | null {
  const styles = useStyles();
  if (templates.length === 0) {
    return null;
  }

  return (
    <ScrollView
      horizontal
      contentContainerStyle={styles.strip}
      showsHorizontalScrollIndicator={false}
    >
      {templates.map((template) => (
        <Pressable
          key={template.id}
          accessibilityRole="button"
          accessibilityLabel={'Quick fill ' + template.name}
          style={styles.chip}
          onPress={() => onSelect(template)}
        >
          <Text variant="caption">{template.name}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  strip: { gap: theme.spacing.xs },
  chip: {
    minHeight: theme.sizes.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
}));
