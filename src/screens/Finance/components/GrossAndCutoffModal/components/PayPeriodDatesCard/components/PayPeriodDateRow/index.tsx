import { useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { DatePickerModal, IconButton, Text, TextButton } from '@/components';
import { addDays, isLocalDate } from '@/domain';
import { makeStyles } from '@/theme';
import { formatDateWithMonthShort } from '@/utils';
interface Props {
  label: string;
  date: string;
  onChange: (value: string) => void;
}
export function PayPeriodDateRow({ label, date, onChange }: Props): ReactElement | null {
  const [picker, setPicker] = useState(false),
    styles = useStyles();
  if (!isLocalDate(date)) return null;
  return (
    <View style={styles.row}>
      <Text variant="body" style={styles.label}>
        {label}
      </Text>
      <View style={styles.controls}>
        <IconButton
          iconName="chevron-left"
          accessibilityLabel={'Earlier ' + label}
          onPress={() => onChange(addDays(date, -1))}
        />
        <TextButton
          tone="text"
          label={formatDateWithMonthShort(date)}
          accessibilityLabel={'Select ' + label}
          onPress={() => setPicker(true)}
        />
        <IconButton
          iconName="chevron-right"
          accessibilityLabel={'Later ' + label}
          onPress={() => onChange(addDays(date, 1))}
        />
      </View>
      {picker && (
        <DatePickerModal
          visible
          title={'Select ' + label}
          selectedDate={date}
          onClose={() => setPicker(false)}
          onConfirm={(d) => {
            if (d) onChange(d);
            setPicker(false);
          }}
        />
      )}
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  row: {
    minHeight: theme.sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.sm,
  },
  controls: { flexDirection: 'row', alignItems: 'center' },
  label: { flexGrow: 1 },
}));
