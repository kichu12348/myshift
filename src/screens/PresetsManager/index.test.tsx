import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ROOT_ROUTES } from '@/constants/routes';
import { repositories } from '@/db';
import type { RootStackParamList } from '@/navigation/types';
import { useFinanceStore } from '@/store';
import { renderWithProviders } from '@/testing';
import { PresetsManagerScreen } from './index';

jest.mock('@/hooks', () => {
  const actual = jest.requireActual<Record<string, unknown>>('@/hooks');
  return {
    ...actual,
    useToday: () => '2026-11-06',
  };
});

jest.mock('@/db', () => ({
  repositories: {
    finance: jest
      .requireActual<typeof import('@/testing/financeRepository')>('@/testing/financeRepository')
      .fakeFinanceRepository(),
  },
}));

function createMockNavigation() {
  const nav = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    dispatch: jest.fn(),
    setParams: jest.fn(),
    addListener: jest.fn(() => jest.fn()),
    removeListener: jest.fn(),
    reset: jest.fn(),
    isFocused: jest.fn(() => true),
    canGoBack: jest.fn(() => true),
    getId: jest.fn(),
    getState: jest.fn(),
    getParent: jest.fn(),
    setOptions: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
    pop: jest.fn(),
    popToTop: jest.fn(),
  };
  return nav as unknown as NativeStackNavigationProp<
    RootStackParamList,
    typeof ROOT_ROUTES.PRESETS_MANAGER
  >;
}

describe('PresetsManagerScreen', () => {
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

  it('switches between Check A, Check B, and 3rd Check tabs and adds/applies presets', async () => {
    const navigation = createMockNavigation();
    const route: RouteProp<RootStackParamList, typeof ROOT_ROUTES.PRESETS_MANAGER> = {
      key: 'PresetsManager-1',
      name: ROOT_ROUTES.PRESETS_MANAGER,
      params: { paycheckKey: '2026-11-06' },
    };

    await renderWithProviders(<PresetsManagerScreen navigation={navigation} route={route} />);

    expect(screen.getByText('Send Money Home')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Check B' }));
    expect(screen.getByText('Rent')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: '3rd Check' }));
    expect(screen.getByText('Extra Savings')).toBeTruthy();

    // Add a new preset under 3rd Check
    await fireEvent.press(screen.getByRole('button', { name: 'Add preset' }));
    await fireEvent.changeText(await screen.findByLabelText('Preset name'), 'Vacation');
    await fireEvent.changeText(screen.getByLabelText('Preset amount'), '300');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Vacation')).toBeTruthy();

    // Apply 3rd Check presets to current paycheck
    await fireEvent.press(screen.getByRole('button', { name: 'Apply to current paycheck' }));
    await waitFor(() => {
      expect(useFinanceStore.getState().items.map((i) => i.name)).toEqual([
        'Extra Savings',
        'Vacation',
      ]);
      expect(navigation.goBack).toHaveBeenCalled();
    });
  });
});
