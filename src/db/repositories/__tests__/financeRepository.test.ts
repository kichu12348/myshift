import { DataIntegrityError } from '@/db/errors';
import {
  mapFinanceCheck,
  mapFinanceCheckItem,
  mapFinanceCheckTemplate,
  mapFinanceTemplateItem,
} from '../financeRepository';

describe('financeRepository mappers & validation', () => {
  it('maps valid check template, template item, check, and check item rows', () => {
    expect(
      mapFinanceCheckTemplate({
        id: 'tpl-1',
        name: 'Paycheck 1',
        color: 'purple',
        defaultDurationDays: 14,
        defaultStartDay: null,
        defaultEndDay: null,
        sortOrder: 1,
      }).name,
    ).toBe('Paycheck 1');

    expect(
      mapFinanceTemplateItem({
        id: 'ti-1',
        templateId: 'tpl-1',
        name: 'Phone',
        category: 'bill',
        valueMode: 'fixed',
        value: 90,
        icon: 'wifi',
        color: 'blue',
        sortOrder: 1,
      }).value,
    ).toBe(90);

    expect(
      mapFinanceCheck({
        id: 'chk-1',
        name: 'Paycheck 1',
        startDate: '2026-11-01',
        endDate: '2026-11-14',
        color: 'purple',
        templateId: 'tpl-1',
        manualAmountOverride: null,
        sortOrder: 1,
      }).startDate,
    ).toBe('2026-11-01');

    expect(
      mapFinanceCheckItem({
        id: 'ci-1',
        checkId: 'chk-1',
        templateItemId: 'ti-1',
        name: 'Phone',
        category: 'bill',
        valueMode: 'fixed',
        value: 90,
        icon: 'wifi',
        color: 'blue',
        isPaid: false,
        sortOrder: 1,
      }).isPaid,
    ).toBe(false);
  });

  it('throws DataIntegrityError when rows violate domain invariants', () => {
    expect(() =>
      mapFinanceCheck({
        id: 'bad-chk',
        name: 'Broken',
        startDate: '2026-11-20',
        endDate: '2026-11-10',
        color: 'blue',
        templateId: null,
        manualAmountOverride: null,
        sortOrder: 1,
      }),
    ).toThrow(DataIntegrityError);

    expect(() =>
      mapFinanceCheckTemplate({
        id: 'bad-tpl',
        name: 'Broken',
        color: 'blue',
        defaultDurationDays: 0,
        defaultStartDay: null,
        defaultEndDay: null,
        sortOrder: 1,
      }),
    ).toThrow(DataIntegrityError);

    expect(() =>
      mapFinanceCheckItem({
        id: 'bad-ci',
        checkId: 'chk-1',
        templateItemId: null,
        name: 'Rent',
        category: 'bill',
        valueMode: 'fixed',
        value: -10,
        icon: 'home',
        color: 'blue',
        isPaid: false,
        sortOrder: 1,
      }),
    ).toThrow(DataIntegrityError);
  });
});
