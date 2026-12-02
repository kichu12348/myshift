import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ROOT_ROUTES } from '@/constants/routes';
import type { Rotation, RotationException, Shift, ShiftTemplate } from '@/domain';
import { repositories } from '@/db';
import { haptics } from '@/services';
import { useFinanceStore } from '@/store';
import { renderWithProviders } from '@/testing';
import { FinanceScreen } from './index';

const mockNavigate = jest.fn();

const mockDayTemplate: ShiftTemplate = {
  id: 'tpl-day',
  name: 'Day',
  icon: 'sun',
  color: '#F59E0B',
  startTime: '07:00',
  endTime: '19:00',
  breakMinutes: 60,
  hourlyRate: 40, // 11h * $40 = $440 per shift
  isOff: false,
  reminderOverride: null,
  archivedAt: null,
};

const makeWorkShift = (id: string, date: Shift['date']): Shift => ({
  id,
  date,
  templateId: 'tpl-day',
  name: 'Day',
  icon: 'sun',
  color: '#F59E0B',
  isOff: false,
  startsAt: new Date(`${date}T07:00:00`).getTime(),
  endsAt: new Date(`${date}T19:00:00`).getTime(),
  breakMinutes: 60,
  notes: '',
  source: 'manual',
  rotationId: null,
  reminderOverride: null,
  createdAt: 1,
  updatedAt: 1,
});

const mockShifts: readonly Shift[] = [
  makeWorkShift('s-1', '2026-11-02'),
  makeWorkShift('s-2', '2026-11-04'),
  makeWorkShift('s-3', '2026-11-08'),
  makeWorkShift('s-4', '2026-11-12'),
  makeWorkShift('s-5', '2026-11-18'),
  makeWorkShift('s-6', '2026-11-22'),
];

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
    shifts: {
      getByDateRange: jest.fn((from: string, to: string): Promise<Shift[]> =>
        Promise.resolve(mockShifts.filter((s) => s.date >= from && s.date <= to)),
      ),
    },
    rotationExceptions: {
      getByDateRange: jest.fn((): Promise<RotationException[]> => Promise.resolve([])),
    },
    rotations: {
      getAll: jest.fn((): Promise<Rotation[]> => Promise.resolve([])),
    },
    templates: {
      getAll: jest.fn((): Promise<ShiftTemplate[]> => Promise.resolve([mockDayTemplate])),
    },
  },
}));

describe('FinanceScreen', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await repositories.finance.restore({
      checkTemplates: [],
      templateItems: [],
      checks: [],
      checkItems: [],
    });
    useFinanceStore.getState().reset();
    await useFinanceStore.getState().initialize();
  });

  it.each(['light', 'dark'] as const)(
    'creates checks with forward-lock & chaining, queries live shift earnings, and toggles income in %s mode',
    async (theme) => {
      await renderWithProviders(<FinanceScreen />, { theme });

      expect(await screen.findByText('No checks yet')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Open check charts' })).toBeNull();

      // Open full-screen calendar in create mode via empty state CTA
      await fireEvent.press(screen.getByRole('button', { name: 'Plan First Check' }));
      expect(await screen.findByText('New Check')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Template Paycheck 1' }));
      await fireEvent.changeText(screen.getByLabelText('Check name'), 'First November Check');
      await fireEvent.press(screen.getByRole('button', { name: 'Save Check' }));

      // Check 1 covers Nov 1..14 -> 4 shifts * $440 = $1,760.00 minus $1,590 bills = $170.00 left
      expect(await screen.findByText('First November Check')).toBeTruthy();
      expect(screen.getByText('4 shifts · Nov 1 – Nov 14')).toBeTruthy();
      expect(screen.getByText('$1,760.00')).toBeTruthy();
      expect(screen.getByText('Send Money Home')).toBeTruthy();
      expect(screen.getAllByText('$170.00').length).toBeGreaterThanOrEqual(1);

      // Toggle Send Money Home as paid
      await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark Send Money Home as paid' }));
      await waitFor(() => {
        expect(
          screen.getByRole('checkbox', { name: 'Mark Send Money Home as paid', checked: true }),
        ).toBeTruthy();
      });

      // Open full-screen New Check modal -> dates <= Nov 14 must be disabled; start auto-chains to Nov 15
      await fireEvent.press(screen.getByRole('button', { name: 'New check' }));
      expect(await screen.findByText('Nov 15 – Nov 28 · Tap end date')).toBeTruthy();
      expect(
        screen.getByRole('button', { name: 'Sunday, 1 November 2026, First November Check' }),
      ).toBeDisabled();
      expect(
        screen.getByRole('button', { name: 'Saturday, 14 November 2026, First November Check' }),
      ).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Sunday, 15 November 2026' })).not.toBeDisabled();

      // Tapping an enabled date >= Nov 15 immediately sets endDate; navigating months & tapping Change start jumps back
      await fireEvent.press(screen.getByRole('button', { name: 'Saturday, 21 November 2026' }));
      expect(screen.getByText('Nov 15 – Nov 21 · Tap end date')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Next month' }));
      expect(screen.getByText('December 2026')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Change start date' }));
      expect(screen.getByText('November 2026')).toBeTruthy();
      expect(screen.getByText('Nov 15 – Nov 21 · Tap start date')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Sunday, 15 November 2026' }));

      await fireEvent.press(screen.getByRole('button', { name: 'Template Paycheck 2' }));
      await fireEvent.changeText(screen.getByLabelText('Check name'), 'Rent Check');
      await fireEvent.press(screen.getByRole('button', { name: 'Save Check' }));

      // Check 2 covers Nov 15..28 -> 2 shifts * $440 = $880.00
      expect(await screen.findByText('Rent Check')).toBeTruthy();
      expect(screen.getByText('2 shifts · Nov 15 – Nov 28')).toBeTruthy();
      expect(screen.getByText('$880.00')).toBeTruthy();
      expect(screen.getByText('Rent')).toBeTruthy();

      // Switch Income to Manual ($2,000), save, then reset back to From Shifts
      await fireEvent.press(screen.getByRole('button', { name: 'Edit check income' }));
      await fireEvent.press(await screen.findByRole('radio', { name: 'Manual' }));
      await fireEvent.changeText(screen.getByLabelText('Manual check amount'), '2000');
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      expect(await screen.findByText('Income (Manual)')).toBeTruthy();
      expect(screen.getByText('$2,000.00')).toBeTruthy();

      // EditCheckIncomeModal stays a compact centered dialog that can be dismissed via backdrop
      await fireEvent.press(screen.getByRole('button', { name: 'Edit check income' }));
      expect(await screen.findByText('Check Income')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Dismiss dialog' }));
      await waitFor(() => {
        expect(screen.queryByText('Check Income')).toBeNull();
      });

      await fireEvent.press(screen.getByRole('button', { name: 'Edit check income' }));
      await fireEvent.press(await screen.findByRole('radio', { name: 'From Shifts' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      expect(await screen.findByText('Income (Shifts)')).toBeTruthy();
      expect(screen.getByText('$880.00')).toBeTruthy();

      // Step back to First November Check
      await fireEvent.press(screen.getByRole('button', { name: 'Previous check' }));
      expect(await screen.findByText('First November Check')).toBeTruthy();

      // Open interactive Paycheck Breakdown charts modal for First November Check
      await fireEvent.press(screen.getByRole('button', { name: 'Open check charts' }));
      expect(await screen.findByText('First November Check Breakdown')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Pie slice Send Money Home' }));
      await fireEvent.press(screen.getByRole('radio', { name: 'Bars' }));
      expect(screen.getByTestId('mock-bar-chart')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Close charts' }));
      await waitFor(() => {
        expect(screen.queryByText('First November Check Breakdown')).toBeNull();
      });
    },
  );

  it('blocks crossing overlap in edit mode, closes full-screen modals via close button, and edits bills', async () => {
    const errorHapticSpy = jest.spyOn(haptics, 'error');
    await useFinanceStore.getState().createCheck({
      name: 'First Check',
      startDate: '2026-11-01',
      endDate: '2026-11-10',
      color: 'purple',
      templateId: 'template-paycheck-1',
      manualAmountOverride: 2500,
    });
    await useFinanceStore.getState().createCheck({
      name: 'Rent Check',
      startDate: '2026-11-15',
      endDate: '2026-11-28',
      color: 'blue',
      templateId: 'template-paycheck-2',
      manualAmountOverride: 2500,
    });

    await renderWithProviders(<FinanceScreen />);
    expect(await screen.findByText('First Check')).toBeTruthy();

    // Open full-screen Checks & Dates modal -> clicking check or snake selects it without closing modal
    await fireEvent.press(screen.getByRole('button', { name: 'Open check calendar' }));
    expect(await screen.findByText('Checks & Dates')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Tuesday, 3 November 2026, First Check' }).props
        .accessibilityState,
    ).toEqual({ disabled: false, selected: true });

    // Click Rent Check in legend -> selects Rent Check's snake and keeps Checks & Dates modal open
    await fireEvent.press(screen.getByRole('button', { name: 'Select Rent Check' }));
    expect(screen.getByText('Checks & Dates')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Friday, 20 November 2026, Rent Check' }).props
        .accessibilityState,
    ).toEqual({ disabled: false, selected: true });
    expect(
      screen.getByRole('button', { name: 'Tuesday, 3 November 2026, First Check' }).props
        .accessibilityState,
    ).toEqual({ disabled: false, selected: false });

    // Click directly on First Check's snake -> selects First Check and keeps Checks & Dates modal open
    await fireEvent.press(
      screen.getByRole('button', { name: 'Tuesday, 3 November 2026, First Check' }),
    );
    expect(screen.getByText('Checks & Dates')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Tuesday, 3 November 2026, First Check' }).props
        .accessibilityState,
    ).toEqual({ disabled: false, selected: true });

    // Edit First Check -> Rent Check dates are disabled
    await fireEvent.press(screen.getByRole('button', { name: 'Edit First Check' }));
    expect(
      screen.getByRole('button', { name: 'Friday, 20 November 2026, Rent Check' }),
    ).toBeDisabled();

    // Tapping Nov 30 (across Rent Check Nov 15..28) blocks with inline notice + haptics.error()
    await fireEvent.press(screen.getByRole('button', { name: 'Monday, 30 November 2026' }));
    expect(
      await screen.findByText('Cannot overlap with Rent Check (Nov 15 – Nov 28)'),
    ).toBeTruthy();
    expect(errorHapticSpy).toHaveBeenCalledTimes(1);

    // Close full-screen calendar modal via header close button
    await fireEvent.press(screen.getByRole('button', { name: 'Close calendar' }));
    await waitFor(() => {
      expect(screen.queryByText('Edit Check')).toBeNull();
    });

    // Navigate to custom templates manager
    await fireEvent.press(screen.getByRole('button', { name: 'Manage check templates' }));
    expect(mockNavigate).toHaveBeenCalledWith(ROOT_ROUTES.FINANCE_TEMPLATES);

    // Open full-screen BillEditorModal and close via close button, then add a bill and delete Phone
    await fireEvent.press(screen.getByRole('button', { name: 'Add bill' }));
    expect(await screen.findByText('New Bill')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close bill editor' }));
    await waitFor(() => {
      expect(screen.queryByText('New Bill')).toBeNull();
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Add bill' }));
    await fireEvent.changeText(await screen.findByLabelText('Bill name'), 'Transit Pass');
    await fireEvent.changeText(screen.getByLabelText('Bill amount'), '100');
    await fireEvent.press(screen.getByRole('button', { name: 'Icon & Color' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save Bill' }));
    expect(await screen.findByText('Transit Pass')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit Phone' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm Delete' }));
    await waitFor(() => {
      expect(screen.queryByText('Phone')).toBeNull();
    });
  });
});
