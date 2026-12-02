import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ROOT_ROUTES } from '@/constants/routes';
import { repositories } from '@/db';
import type { Rotation, RotationException, Shift, ShiftTemplate } from '@/domain';
import { useFinanceStore } from '@/store';
import { renderWithProviders } from '@/testing';
import { FinanceTemplatesScreen } from './index';

const mockGoBack = jest.fn();

jest.mock('@/db', () => ({
  repositories: {
    finance: jest
      .requireActual<typeof import('@/testing/financeRepository')>('@/testing/financeRepository')
      .fakeFinanceRepository(),
    shifts: {
      getByDateRange: jest.fn((): Promise<Shift[]> => Promise.resolve([])),
    },
    rotationExceptions: {
      getByDateRange: jest.fn((): Promise<RotationException[]> => Promise.resolve([])),
    },
    rotations: {
      getAll: jest.fn((): Promise<Rotation[]> => Promise.resolve([])),
    },
    templates: {
      getAll: jest.fn((): Promise<ShiftTemplate[]> => Promise.resolve([])),
    },
  },
}));

describe('FinanceTemplatesScreen', () => {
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

  it('lists starter templates and creates, edits, adds items to, and deletes unlimited custom templates', async () => {
    await renderWithProviders(
      <FinanceTemplatesScreen
        navigation={
          {
            goBack: mockGoBack,
            canGoBack: () => true,
          } as unknown as Parameters<typeof FinanceTemplatesScreen>[0]['navigation']
        }
        route={{
          key: 'FinanceTemplates-1',
          name: ROOT_ROUTES.FINANCE_TEMPLATES,
          params: undefined,
        }}
      />,
    );

    expect(screen.getByText('Paycheck 1')).toBeTruthy();
    expect(screen.getByText('Paycheck 2')).toBeTruthy();
    expect(screen.getByText('Send Money Home')).toBeTruthy();
    expect(screen.getByText('Rent')).toBeTruthy();

    // Create a 3rd custom template
    await fireEvent.press(screen.getByRole('button', { name: 'New template' }));
    await fireEvent.changeText(await screen.findByLabelText('Template name'), 'Bonus Pool');
    await fireEvent.press(screen.getByRole('button', { name: 'Color Emerald' }));
    await fireEvent.changeText(screen.getByLabelText('Default length in days'), '30');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Bonus Pool')).toBeTruthy();

    // Add a bill inside Bonus Pool template
    await fireEvent.press(screen.getByRole('button', { name: 'Add bill to Bonus Pool' }));
    await fireEvent.changeText(await screen.findByLabelText('Template bill name'), 'TFSA Top-up');
    await fireEvent.changeText(screen.getByLabelText('Template bill amount'), '25');
    await fireEvent.press(screen.getByRole('radio', { name: 'Percent' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('TFSA Top-up')).toBeTruthy();
    expect(screen.getByText('25%')).toBeTruthy();

    // Edit and delete Bonus Pool template
    await fireEvent.press(screen.getByRole('button', { name: 'Edit template Bonus Pool' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete Template' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm Delete' }));

    await waitFor(() => {
      expect(screen.queryByText('Bonus Pool')).toBeNull();
    });
  });
});
