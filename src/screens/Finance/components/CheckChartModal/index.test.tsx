import { fireEvent, screen } from '@testing-library/react-native';
import {
  computeCheckSummary,
  type CheckShiftIncome,
  type FinanceCheck,
  type FinanceCheckItem,
} from '@/domain';
import { renderWithProviders } from '@/testing';
import { CheckChartModal } from './index';

const sampleCheck: FinanceCheck = {
  id: 'check-1',
  name: 'Paycheck 1',
  startDate: '2026-11-01',
  endDate: '2026-11-14',
  color: 'purple',
  templateId: null,
  manualAmountOverride: null,
  sortOrder: 1,
};

const sampleIncome: CheckShiftIncome = {
  shiftCount: 4,
  totalHours: 44,
  autoShiftIncome: 2000,
  effectiveIncome: 2000,
  isManualOverride: false,
};

const sampleItems: readonly FinanceCheckItem[] = [
  {
    id: 'item-1',
    checkId: 'check-1',
    templateItemId: null,
    name: 'Rent',
    category: 'bill',
    valueMode: 'fixed',
    value: 1200,
    icon: 'home',
    color: 'blue',
    isPaid: true,
    sortOrder: 1,
  },
  {
    id: 'item-2',
    checkId: 'check-1',
    templateItemId: null,
    name: 'Utilities',
    category: 'bill',
    valueMode: 'fixed',
    value: 200,
    icon: 'zap',
    color: 'amber',
    isPaid: false,
    sortOrder: 2,
  },
];

describe('CheckChartModal', () => {
  it.each(['light', 'dark'] as const)(
    'switches between Pie and Bars and syncs interactive slice, bar, and legend selection in %s mode',
    async (theme) => {
      const onClose = jest.fn();
      const summary = computeCheckSummary(2000, sampleItems, sampleCheck);

      await renderWithProviders(
        <CheckChartModal
          check={sampleCheck}
          income={sampleIncome}
          summary={summary}
          onClose={onClose}
        />,
        { theme },
      );

      expect(screen.getByText('Paycheck 1 Breakdown')).toBeTruthy();
      expect(screen.getByText('Nov 1 – Nov 14 · $2,000.00')).toBeTruthy();
      expect(screen.getByTestId('mock-pie-chart')).toBeTruthy();

      // Tap Rent slice on PieChart -> updates inspection card and toggles selection
      await fireEvent.press(screen.getByRole('button', { name: 'Pie slice Rent' }));
      expect(screen.getByText('Paid · 60% of paycheck')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Inspect Rent' }).props.accessibilityState).toEqual(
        {
          selected: true,
        },
      );

      // Switch to Bars view -> selection stays synced on Utilities when bar is pressed
      await fireEvent.press(screen.getByRole('radio', { name: 'Bars' }));
      expect(screen.getByTestId('mock-bar-chart')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Bar Utiliti…' }));
      expect(screen.getByText('Upcoming · 10% of paycheck')).toBeTruthy();

      // Tap Utilities legend row again to clear selection back to check totals
      await fireEvent.press(screen.getByRole('button', { name: 'Inspect Utilities' }));
      expect(screen.getByText('Allocated')).toBeTruthy();
      expect(screen.getByText('$1,400.00')).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Close charts' }));
      expect(onClose).toHaveBeenCalledTimes(1);
    },
  );

  it('shows empty state when check has zero income and zero bills', async () => {
    const emptyIncome: CheckShiftIncome = {
      shiftCount: 0,
      totalHours: 0,
      autoShiftIncome: 0,
      effectiveIncome: 0,
      isManualOverride: false,
    };
    const emptySummary = computeCheckSummary(0, [], sampleCheck);

    await renderWithProviders(
      <CheckChartModal
        check={sampleCheck}
        income={emptyIncome}
        summary={emptySummary}
        onClose={jest.fn()}
      />,
    );

    expect(
      screen.getByText('No positive income or bills to chart for this check yet.'),
    ).toBeTruthy();
  });
});
