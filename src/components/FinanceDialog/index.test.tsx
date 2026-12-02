import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from '@/components/Text';
import { renderWithProviders } from '@/testing';
import { FinanceDialog } from './index';

describe('FinanceDialog', () => {
  it.each(['light', 'dark'] as const)(
    'renders centered dialog content, error text, save button, and backdrop/close dismissals in %s mode',
    async (theme) => {
      const onSave = jest.fn();
      const onClose = jest.fn();

      await renderWithProviders(
        <FinanceDialog
          visible
          title="Edit Item"
          subtitle="Paycheck 1"
          error="Amount is required"
          closeLabel="Close editor"
          onSave={onSave}
          onClose={onClose}
        >
          <Text>Body Content</Text>
        </FinanceDialog>,
        { theme },
      );

      expect(screen.getByText('Edit Item')).toBeTruthy();
      expect(screen.getByText('Paycheck 1')).toBeTruthy();
      expect(screen.getByText('Body Content')).toBeTruthy();
      expect(screen.getByText('Amount is required')).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      expect(onSave).toHaveBeenCalledTimes(1);

      await fireEvent.press(screen.getByRole('button', { name: 'Dismiss dialog' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Close editor' }));
      expect(onClose).toHaveBeenCalledTimes(2);
    },
  );
});
