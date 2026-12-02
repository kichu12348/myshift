import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ROOT_ROUTES } from '@/constants/routes';
import { repositories } from '@/db';
import { useFinanceStore } from '@/store';
import { renderWithProviders } from '@/testing';
import { FinanceScreen } from './index';

const mockNavigate = jest.fn();

jest.mock('@/hooks', () => {
  const actual = jest.requireActual<Record<string, unknown>>('@/hooks');
  return {
    ...actual,
    useToday: () => '2026-11-06',
  };
});

jest.mock('@react-navigation/native', () => {
  const react = jest.requireActual<typeof import('react')>('react');
  const actual = jest.requireActual<Record<string, unknown>>('@react-navigation/native');
  return {
    ...actual,
    useNavigation: () => ({
      navigate: mockNavigate,
    }),
    useFocusEffect: (cb: () => void) => react.useEffect(cb, [cb]),
  };
});

jest.mock('@/db', () => ({
  repositories: {
    finance: jest
      .requireActual<typeof import('@/testing/financeRepository')>('@/testing/financeRepository')
      .fakeFinanceRepository(),
  },
}));

describe('FinanceScreen', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await repositories.finance.restore({
      settings: null,
      presets: [],
      paychecks: [],
      items: [],
    });
    useFinanceStore.getState().reset();
    await useFinanceStore.getState().initialize('2026-11-06');
  });

  it.each(['light', 'dark'] as const)(
    'steps between Check A, Check B, and 3rd Check, edits deposit, and toggles paid in %s mode',
    async (theme) => {
      await renderWithProviders(<FinanceScreen />, { theme });

      expect(await screen.findByText('Nov 6, 2026')).toBeTruthy();
      expect(screen.getByText('Check A')).toBeTruthy();
      expect(screen.getByText('Send Money Home')).toBeTruthy();
      expect(screen.getAllByText('$910.00').length).toBeGreaterThanOrEqual(1);

      // Step to Check B (Nov 20, 2026)
      await fireEvent.press(screen.getByRole('button', { name: 'Next paycheck' }));
      expect(await screen.findByText('Nov 20, 2026')).toBeTruthy();
      expect(screen.getByText('Check B')).toBeTruthy();
      expect(screen.getByText('Rent')).toBeTruthy();
      expect(screen.getAllByText('$830.00').length).toBeGreaterThanOrEqual(1);

      // Step forward to Jan 29, 2027 (3rd Check of Jan 2027: Dec 4 -> Dec 18 -> Jan 1 -> Jan 15 -> Jan 29)
      for (let i = 0; i < 5; i++) {
        await fireEvent.press(screen.getByRole('button', { name: 'Next paycheck' }));
      }
      expect(await screen.findByText('Jan 29, 2027')).toBeTruthy();
      expect(screen.getByText('3rd Check')).toBeTruthy();
      expect(screen.getByText('Extra Savings')).toBeTruthy();
      expect(screen.getAllByText('$2,000.00').length).toBeGreaterThanOrEqual(1);

      // Return to Nov 6, 2026 Check A by tapping the date title
      await fireEvent.press(screen.getByRole('button', { name: /Paycheck date Jan 29, 2027/ }));
      expect(await screen.findByText('Nov 6, 2026')).toBeTruthy();

      // Edit paycheck deposit amount
      await fireEvent.press(screen.getByRole('button', { name: 'Edit paycheck deposit' }));
      await fireEvent.changeText(await screen.findByLabelText('Paycheck amount'), '3000');
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      expect(await screen.findByText('$3,000.00')).toBeTruthy();
      expect(screen.getAllByText('$1,410.00').length).toBeGreaterThanOrEqual(1);

      // Toggle Send Money Home as paid
      await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark Send Money Home as paid' }));
      await waitFor(() => {
        expect(
          screen.getByRole('checkbox', { name: 'Mark Send Money Home as paid', checked: true }),
        ).toBeTruthy();
      });
      expect(screen.getByText('Paid $1,500.00 · Upcoming $90.00 · Left $1,410.00')).toBeTruthy();
    },
  );

  it('adds a recurring bill that syncs to future checks without mutating past checks', async () => {
    // Pre-materialize past Check A (Oct 9, 2026) and future Check A (Dec 4, 2026)
    await useFinanceStore.getState().ensurePaycheckLoaded('2026-10-09', '2026-11-06');
    await useFinanceStore.getState().ensurePaycheckLoaded('2026-12-04', '2026-11-06');

    await renderWithProviders(<FinanceScreen />);
    expect(await screen.findByText('Nov 6, 2026')).toBeTruthy();

    // Add a new bill with default repeat=true
    await fireEvent.press(screen.getByRole('button', { name: 'Add bill' }));
    await fireEvent.changeText(await screen.findByLabelText('Bill name'), 'Gym');
    await fireEvent.changeText(screen.getByLabelText('Bill amount'), '50');
    expect(screen.getByText('Left after this bill')).toBeTruthy();
    expect(screen.getByText('$860.00')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Gym')).toBeTruthy();

    // Step forward 2 paychecks to Dec 4, 2026 (future Check A) -> Gym is present
    await fireEvent.press(screen.getByRole('button', { name: 'Next paycheck' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next paycheck' }));
    expect(await screen.findByText('Dec 4, 2026')).toBeTruthy();
    expect(await screen.findByText('Gym')).toBeTruthy();

    // Step backward 4 paychecks to Oct 9, 2026 (past Check A) -> Gym is NOT present
    for (let i = 0; i < 4; i++) {
      await fireEvent.press(screen.getByRole('button', { name: 'Previous paycheck' }));
    }
    expect(await screen.findByText('Oct 9, 2026')).toBeTruthy();
    expect(await screen.findByText('Send Money Home')).toBeTruthy();
    expect(screen.queryByText('Gym')).toBeNull();
  });

  it('deletes a bill with confirmation, switches paycheck preset, and navigates to PresetsManager', async () => {
    await renderWithProviders(<FinanceScreen />);
    expect(await screen.findByText('Send Money Home')).toBeTruthy();

    // Edit and delete Phone & Internet
    await fireEvent.press(screen.getByRole('button', { name: 'Edit Phone & Internet' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm Delete' }));
    await waitFor(() => {
      expect(screen.queryByText('Phone & Internet')).toBeNull();
    });

    // Switch Check A to Load Check B preset
    await fireEvent.press(screen.getByRole('button', { name: /Switch preset/ }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Load Check B' }));
    expect(await screen.findByText('Rent')).toBeTruthy();

    // Open Recurring Presets screen
    await fireEvent.press(screen.getByRole('button', { name: 'Recurring presets' }));
    expect(mockNavigate).toHaveBeenCalledWith(ROOT_ROUTES.PRESETS_MANAGER, {
      paycheckKey: '2026-11-06',
    });
  });
});
