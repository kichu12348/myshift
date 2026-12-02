import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import type { FinanceCheck } from '@/domain';
import { renderWithProviders } from '@/testing';
import { CheckSnakeCalendarGrid } from './index';

function isStyleProp(value: unknown): value is StyleProp<ViewStyle> {
  return value === null || value === undefined || typeof value === 'object' || Array.isArray(value);
}

function findSegmentTrackStyle(buttonLabel: string): ViewStyle {
  const button = screen.getByRole('button', { name: buttonLabel });
  const track = button.children[0];
  if (typeof track === 'string' || track === undefined) {
    throw new Error(`Expected snake track view inside ${buttonLabel}`);
  }
  const rawStyle: unknown = track.props.style;
  if (!isStyleProp(rawStyle)) {
    throw new Error(`Unexpected style prop inside ${buttonLabel}`);
  }
  const flattened = StyleSheet.flatten(rawStyle);
  if (flattened === undefined || flattened === null) {
    throw new Error(`Expected flattened style inside ${buttonLabel}`);
  }
  return flattened;
}

describe('CheckSnakeCalendarGrid', () => {
  it.each(['light', 'dark'] as const)(
    'renders seamless snake-bar segments without vertical borders between consecutive days in %s mode',
    async (theme) => {
      const onPressDay = jest.fn();

      await renderWithProviders(
        <CheckSnakeCalendarGrid
          visibleMonth={{ year: 2026, month: 11 }}
          weekStart={1}
          today="2026-11-29"
          checks={[]}
          editingCheckId={null}
          selectionMode="create"
          draftStart="2026-11-29"
          draftEnd="2026-12-06"
          draftColor="blue"
          onPressDay={onPressDay}
        />,
        { theme },
      );

      const startStyle = findSegmentTrackStyle('Sunday, 29 November 2026');
      expect(startStyle.borderTopLeftRadius).toBeGreaterThan(0);
      expect(startStyle.borderBottomLeftRadius).toBeGreaterThan(0);
      expect(startStyle.borderTopRightRadius).toBe(0);
      expect(startStyle.borderRightWidth).toBe(0);

      // Monday Nov 30 through Saturday Dec 5 are seamless 'middle' segments with zero vertical borders
      const monStyle = findSegmentTrackStyle('Monday, 30 November 2026');
      expect(monStyle.borderTopLeftRadius).toBe(0);
      expect(monStyle.borderBottomLeftRadius).toBe(0);
      expect(monStyle.borderTopRightRadius).toBe(0);
      expect(monStyle.borderBottomRightRadius).toBe(0);
      expect(monStyle.borderLeftWidth).toBe(0);
      expect(monStyle.borderRightWidth).toBe(0);
      expect(monStyle.borderTopWidth).toBeGreaterThan(0);
      expect(monStyle.borderBottomWidth).toBeGreaterThan(0);

      const tueStyle = findSegmentTrackStyle('Tuesday, 1 December 2026');
      expect(tueStyle.borderTopLeftRadius).toBe(0);
      expect(tueStyle.borderTopRightRadius).toBe(0);
      expect(tueStyle.borderLeftWidth).toBe(0);
      expect(tueStyle.borderRightWidth).toBe(0);

      const endStyle = findSegmentTrackStyle('Sunday, 6 December 2026');
      expect(endStyle.borderTopRightRadius).toBeGreaterThan(0);
      expect(endStyle.borderBottomRightRadius).toBeGreaterThan(0);
      expect(endStyle.borderLeftWidth).toBe(0);

      await fireEvent.press(screen.getByRole('button', { name: 'Sunday, 6 December 2026' }));
      expect(onPressDay).toHaveBeenCalledWith('2026-12-06');
    },
  );

  it('renders single-day range as a fully rounded pill and locks prior check dates', async () => {
    const existing: FinanceCheck = {
      id: 'c1',
      name: 'First Check',
      startDate: '2026-11-01',
      endDate: '2026-11-14',
      color: 'purple',
      templateId: null,
      manualAmountOverride: null,
      sortOrder: 1,
    };

    await renderWithProviders(
      <CheckSnakeCalendarGrid
        visibleMonth={{ year: 2026, month: 11 }}
        weekStart={1}
        today="2026-11-15"
        checks={[existing]}
        editingCheckId={null}
        selectionMode="create"
        draftStart="2026-11-15"
        draftEnd="2026-11-15"
        draftColor="emerald"
        onPressDay={jest.fn()}
      />,
    );

    const singleStyle = findSegmentTrackStyle('Sunday, 15 November 2026');
    expect(singleStyle.borderTopLeftRadius).toBeGreaterThan(0);
    expect(singleStyle.borderBottomLeftRadius).toBeGreaterThan(0);
    expect(singleStyle.borderTopRightRadius).toBeGreaterThan(0);
    expect(singleStyle.borderBottomRightRadius).toBeGreaterThan(0);
    expect(singleStyle.borderLeftWidth).toBeGreaterThan(0);
    expect(singleStyle.borderRightWidth).toBeGreaterThan(0);

    expect(
      screen.getByRole('button', { name: 'Saturday, 14 November 2026, First Check' }),
    ).toBeDisabled();
  });

  it.each(['light', 'dark'] as const)(
    'highlights the selected check snake brighter than non-selected checks in browse mode (%s)',
    async (theme) => {
      const check1: FinanceCheck = {
        id: 'c1',
        name: 'First Check',
        startDate: '2026-11-01',
        endDate: '2026-11-10',
        color: 'blue',
        templateId: null,
        manualAmountOverride: null,
        sortOrder: 1,
      };
      const check2: FinanceCheck = {
        id: 'c2',
        name: 'Second Check',
        startDate: '2026-11-15',
        endDate: '2026-11-24',
        color: 'blue',
        templateId: null,
        manualAmountOverride: null,
        sortOrder: 2,
      };

      await renderWithProviders(
        <CheckSnakeCalendarGrid
          visibleMonth={{ year: 2026, month: 11 }}
          weekStart={1}
          today="2026-11-05"
          checks={[check1, check2]}
          activeCheckId="c1"
          editingCheckId={null}
          selectionMode={null}
          draftStart={null}
          draftEnd={null}
          draftColor="blue"
          onPressDay={jest.fn()}
        />,
        { theme },
      );

      const selectedBtn = screen.getByRole('button', {
        name: 'Thursday, 5 November 2026, First Check',
      });
      const unselectedBtn = screen.getByRole('button', {
        name: 'Wednesday, 18 November 2026, Second Check',
      });
      expect(selectedBtn.props.accessibilityState).toEqual({ disabled: false, selected: true });
      expect(unselectedBtn.props.accessibilityState).toEqual({ disabled: false, selected: false });

      const selectedStyle = findSegmentTrackStyle('Thursday, 5 November 2026, First Check');
      const unselectedStyle = findSegmentTrackStyle('Wednesday, 18 November 2026, Second Check');
      expect(String(selectedStyle.backgroundColor)).toMatch(/59$/);
      expect(String(unselectedStyle.backgroundColor)).toMatch(/24$/);
      expect(selectedStyle.borderTopWidth).toBeGreaterThan(0);
      expect(unselectedStyle.borderTopWidth).toBe(0);
    },
  );
});
