import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '@/testing';
import { CheckColorPicker } from './index';

describe('CheckColorPicker', () => {
  it.each(['light', 'dark'] as const)(
    'renders single-row swatches, marks selected state, and notifies onSelectColor in %s mode',
    async (theme) => {
      const onSelectColor = jest.fn();

      await renderWithProviders(<CheckColorPicker color="purple" onSelectColor={onSelectColor} />, {
        theme,
      });

      expect(screen.getByText('Color')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Color Purple' }).props.accessibilityState).toEqual(
        {
          selected: true,
        },
      );
      expect(screen.getByRole('button', { name: 'Color Blue' }).props.accessibilityState).toEqual({
        selected: false,
      });
      expect(screen.getByRole('button', { name: 'Color Sky' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Color Orange' })).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Color Sky' }));
      expect(onSelectColor).toHaveBeenCalledWith('sky');

      await fireEvent.press(screen.getByRole('button', { name: 'Color Orange' }));
      expect(onSelectColor).toHaveBeenCalledWith('orange');

      await fireEvent.press(screen.getByRole('button', { name: 'Color Emerald' }));
      expect(onSelectColor).toHaveBeenCalledWith('emerald');
    },
  );

  it('hides label when showLabel is false', async () => {
    await renderWithProviders(
      <CheckColorPicker color="blue" onSelectColor={jest.fn()} showLabel={false} />,
    );

    expect(screen.queryByText('Color')).toBeNull();
    expect(screen.getByRole('button', { name: 'Color Blue' })).toBeTruthy();
  });
});
