import { fireEvent, screen } from '@testing-library/react-native';
import {
  DEFAULT_PAY_CYCLE_PROFILE,
  getShiftTimes,
  resolveFinanceCycle,
  type LocalDate,
  type PayCycleSettings,
  type PayPeriodOverride,
  type ResolvedShift,
} from '@/domain';
import { renderWithProviders } from '@/testing';
import { GrossAndCutoffModal, type GrossAndCutoffModalProps } from './index';

function setup(frequency: PayCycleSettings['payFrequency'] = 'monthly'): GrossAndCutoffModalProps {
  const cycle = resolveFinanceCycle('2026-11', DEFAULT_PAY_CYCLE_PROFILE, {
    monthKey: '2026-11',
    payFrequency: frequency,
    anchorPaydayDate: '2026-11-06',
    notes: '',
    customStartDate: null,
    customEndDate: null,
    manualGrossOverride: null,
  });
  return {
    monthKey: '2026-11',
    cycle,
    filter: 'all',
    rate: 30,
    shifts: [],
    weekStartDay: 'monday',
    onPreview: jest.fn(),
    onClose: jest.fn(),
    onSave: jest
      .fn<Promise<void>, [PayCycleSettings, Record<string, PayPeriodOverride>, number]>()
      .mockResolvedValue(undefined),
  };
}
describe('GrossAndCutoffModal', () => {
  it('keeps the monthly sheet quiet and saves hourly rate and overtime settings', async () => {
    const props = setup();
    await renderWithProviders(<GrossAndCutoffModal {...props} />);
    expect(screen.queryByText('Anchor Payday')).toBeNull();
    expect(screen.queryByText('P1')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Base hourly rate'), '32');
    await fireEvent.changeText(screen.getByLabelText('OT Threshold (h)'), '36');
    await fireEvent.changeText(screen.getByLabelText('OT Rate (x)'), '2');
    await fireEvent.press(screen.getByLabelText('Save Override'));
    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({ weeklyOvertimeThresholdHours: 36, overtimeMultiplier: 2 }),
      {},
      32,
    );
  });
  it('edits two paychecks independently from All, retaining a zero manual gross', async () => {
    const props = setup('biweekly');
    await renderWithProviders(<GrossAndCutoffModal {...props} />);
    await fireEvent.press(screen.getByLabelText('Manual gross pay override'));
    await fireEvent.changeText(screen.getByLabelText('Gross earnings amount'), '2600');
    await fireEvent.press(screen.getByText('P2'));
    await fireEvent.press(screen.getByLabelText('Manual gross pay override'));
    await fireEvent.changeText(screen.getByLabelText('Gross earnings amount'), '0');
    await fireEvent.press(screen.getByLabelText('Later Payday Date'));
    await fireEvent.press(screen.getByLabelText('Save Override'));
    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({ payFrequency: 'biweekly' }),
      {
        '2026-11:p1': { manualGrossOverride: 2600 },
        '2026-11:p2': { manualGrossOverride: 0, paydayDate: '2026-11-21' },
      },
      30,
    );
  });
  it('applies a monthly preset and resets dates back to the generated window', async () => {
    const props = setup();
    await renderWithProviders(<GrossAndCutoffModal {...props} />);
    expect(screen.queryByText('Reset dates')).toBeNull();
    await fireEvent.press(screen.getByLabelText('20th to 20th preset'));
    expect(screen.getByText('Oct 21, 2026')).toBeTruthy();
    await fireEvent.press(screen.getByText('Reset dates'));
    expect(screen.queryByText('Reset dates')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Save Override'));
    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({ payFrequency: 'monthly' }),
      { '2026-11:p1': { startDate: null, endDate: null, paydayDate: null } },
      30,
    );
  });
  it('steps the biweekly anchor and discards the draft on cancel', async () => {
    const props = setup();
    await renderWithProviders(<GrossAndCutoffModal {...props} />);
    await fireEvent.press(screen.getByText('Bi-Weekly'));
    await fireEvent.press(screen.getByLabelText('Later Anchor Payday'));
    expect(screen.getByText('14-day cycles step automatically from this payday')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Cancel'));
    expect(props.onClose).toHaveBeenCalled();
    expect(props.onSave).not.toHaveBeenCalled();
  });

  it('displays regular vs overtime hours summary in Auto (Shifts) mode', async () => {
    const dates: LocalDate[] = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'];
    const shifts: ResolvedShift[] = dates.map(
      (date): ResolvedShift => ({
        id: date,
        date,
        templateId: 'day',
        name: 'Day',
        icon: 'sun',
        color: '#5B7DB1',
        ...getShiftTimes(date, '07:00', '19:00'),
        breakMinutes: 0,
        isOff: false,
        origin: 'manual',
        rotationId: null,
        notes: '',
        reminderOverride: null,
      }),
    );
    const props = { ...setup('biweekly'), shifts };
    await renderWithProviders(<GrossAndCutoffModal {...props} />);
    expect(screen.getByText('40h reg ($1,200.00) · 8h OT ($360.00)')).toBeTruthy();
  });
});
