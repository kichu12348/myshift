import {
  mapFinancePreset,
  mapFinanceSettings,
  mapPaycheck,
  mapPaycheckItem,
} from '../financeRepository';
import { DataIntegrityError } from '../../errors';

describe('financeRepository mappers and validation', () => {
  const validPresetRow = {
    id: 'preset-b-rent',
    slot: 'B' as const,
    name: 'Rent',
    category: 'bill' as const,
    valueMode: 'fixed' as const,
    value: 1200,
    icon: 'home',
    color: 'Sky',
    sortOrder: 1,
    isActive: true,
  };

  it('maps valid finance rows cleanly', () => {
    expect(
      mapFinanceSettings({
        id: 'default',
        anchorPaydayDate: '2026-11-06',
        defaultPaycheckAmount: 2500,
      }),
    ).toEqual({
      id: 'default',
      anchorPaydayDate: '2026-11-06',
      defaultPaycheckAmount: 2500,
    });

    expect(mapFinancePreset(validPresetRow)).toMatchObject({ slot: 'B', name: 'Rent' });
    expect(
      mapPaycheck({
        paycheckKey: '2026-11-06',
        slot: 'A',
        amount: 2500,
        isCustomAmount: false,
        isInitialized: true,
      }),
    ).toMatchObject({ paycheckKey: '2026-11-06', slot: 'A' });
    expect(
      mapPaycheckItem({
        ...validPresetRow,
        paycheckKey: '2026-11-20',
        presetId: 'preset-b-rent',
        isPaid: false,
      }),
    ).toMatchObject({ paycheckKey: '2026-11-20', isPaid: false });
  });

  it('throws DataIntegrityError when database rows are corrupt', () => {
    expect(() =>
      mapFinanceSettings({
        id: 'wrong',
        anchorPaydayDate: '2026-11-06',
        defaultPaycheckAmount: 2500,
      }),
    ).toThrow(DataIntegrityError);

    expect(() =>
      mapFinanceSettings({
        id: 'default',
        anchorPaydayDate: '2026-02-30',
        defaultPaycheckAmount: 2500,
      }),
    ).toThrow(DataIntegrityError);

    expect(() =>
      mapFinancePreset({
        ...validPresetRow,
        slot: 'D' as unknown as 'A',
      }),
    ).toThrow(DataIntegrityError);

    expect(() =>
      mapPaycheck({
        paycheckKey: '2026-11-06',
        slot: 'A',
        amount: -10,
        isCustomAmount: false,
        isInitialized: true,
      }),
    ).toThrow(DataIntegrityError);

    expect(() =>
      mapPaycheckItem({
        ...validPresetRow,
        color: 'neon-invalid',
        paycheckKey: '2026-11-20',
        presetId: null,
        isPaid: false,
      }),
    ).toThrow(DataIntegrityError);
  });
});
