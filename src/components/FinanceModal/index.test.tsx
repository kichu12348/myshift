import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from '@/components/Text';
import { renderWithProviders } from '@/testing';
import { FinanceModal } from './index';

describe('FinanceModal', () => {
  it.each(['light', 'dark'] as const)(
    'renders full-screen 3-zone layout with header, scroll body, error, and pinned Save CTA in %s mode',
    async (theme) => {
      const onSave = jest.fn();
      const onClose = jest.fn();

      await renderWithProviders(
        <FinanceModal
          visible
          title="New Bill"
          subtitle="Paycheck 1"
          error="Amount is required"
          closeLabel="Close bill modal"
          saveLabel="Save"
          onSave={onSave}
          onClose={onClose}
        >
          <Text>Modal Body Content</Text>
        </FinanceModal>,
        { theme },
      );

      expect(screen.getByText('New Bill')).toBeTruthy();
      expect(screen.getByText('Paycheck 1')).toBeTruthy();
      expect(screen.getByText('Modal Body Content')).toBeTruthy();
      expect(screen.getByText('Amount is required')).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      expect(onSave).toHaveBeenCalledTimes(1);

      await fireEvent.press(screen.getByRole('button', { name: 'Close bill modal' }));
      expect(onClose).toHaveBeenCalledTimes(1);
    },
  );

  it('omits pinned Save footer when onSave is undefined', async () => {
    const onClose = jest.fn();

    await renderWithProviders(
      <FinanceModal visible title="Checks & Dates" closeLabel="Close calendar" onClose={onClose}>
        <Text>Browse Body</Text>
      </FinanceModal>,
    );

    expect(screen.getByText('Checks & Dates')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});
