import type { LoadedPaycheck } from '@/domain';
import { fakeFinanceRepository } from '@/testing/financeRepository';
import { createFinanceStore } from '../useFinanceStore';

function setup() {
  const repo = fakeFinanceRepository();
  let seq = 0;
  const store = createFinanceStore(repo, () => `id-${++seq}`);
  return { repo, store, actions: store.getState() };
}

describe('useFinanceStore biweekly budgeting', () => {
  it('seeds 6 starter presets and materializes Check A, B, and 3rd Check paychecks', async () => {
    const { store, actions } = setup();
    await actions.initialize('2026-11-06');

    expect(store.getState().presets).toHaveLength(6);
    expect(store.getState().settings).toEqual({
      id: 'default',
      anchorPaydayDate: '2026-11-06',
      defaultPaycheckAmount: 2500,
    });

    await actions.ensurePaycheckLoaded('2026-11-06', '2026-11-06');
    expect(store.getState().paycheck?.slot).toBe('A');
    expect(store.getState().items.map((i) => i.name)).toEqual([
      'Send Money Home',
      'Phone & Internet',
    ]);

    await actions.ensurePaycheckLoaded('2026-11-20', '2026-11-06');
    expect(store.getState().paycheck?.slot).toBe('B');
    expect(store.getState().items.map((i) => i.name)).toEqual([
      'Rent',
      'Utilities',
      'Groceries',
    ]);

    await actions.ensurePaycheckLoaded('2027-01-29', '2026-11-06');
    expect(store.getState().paycheck?.slot).toBe('C');
    expect(store.getState().items.map((i) => i.name)).toEqual(['Extra Savings']);
  });

  it('updates single paycheck amount vs default amount for future uncustomized checks', async () => {
    const { repo, store, actions } = setup();
    await actions.initialize('2026-11-06');

    // Materialize past, current, and two future paychecks
    await actions.ensurePaycheckLoaded('2026-10-23', '2026-11-06');
    await actions.ensurePaycheckLoaded('2026-11-06', '2026-11-06');
    await actions.ensurePaycheckLoaded('2026-11-20', '2026-11-06');
    await actions.ensurePaycheckLoaded('2026-12-04', '2026-11-06');

    // Customize Dec 4 manually first
    await actions.updatePaycheckAmount('2026-12-04', 3100, false);
    expect((await repo.getPaycheck('2026-12-04'))?.paycheck.isCustomAmount).toBe(true);

    // Update Nov 6 as new default -> Nov 20 (uncustomized future) updates; Oct 23 (past) and Dec 4 (custom) do not
    await actions.updatePaycheckAmount('2026-11-06', 2800, true);
    expect(store.getState().settings?.defaultPaycheckAmount).toBe(2800);
    expect((await repo.getPaycheck('2026-10-23'))?.paycheck.amount).toBe(2500);
    expect((await repo.getPaycheck('2026-11-06'))?.paycheck.amount).toBe(2800);
    expect((await repo.getPaycheck('2026-11-20'))?.paycheck.amount).toBe(2800);
    expect((await repo.getPaycheck('2026-12-04'))?.paycheck.amount).toBe(3100);
  });

  it('syncs recurring bills forward to matching future checks without mutating past checks', async () => {
    const { repo, store, actions } = setup();
    await actions.initialize('2026-11-06');

    // Materialize past Check A (Oct 9), current Check A (Nov 6), and future Check A (Dec 4)
    await actions.ensurePaycheckLoaded('2026-10-09', '2026-11-06');
    await actions.ensurePaycheckLoaded('2026-12-04', '2026-11-06');
    await actions.ensurePaycheckLoaded('2026-11-06', '2026-11-06');

    // Add a recurring bill on Nov 6
    await actions.savePaycheckItem(
      '2026-11-06',
      {
        name: 'Transit Pass',
        category: 'bill',
        valueMode: 'fixed',
        value: 140,
        icon: 'truck',
        color: 'Amber',
      },
      true,
    );

    const pastItems = (await repo.getPaycheck('2026-10-09'))?.items ?? [];
    const currentItems = (await repo.getPaycheck('2026-11-06'))?.items ?? [];
    const futureItems = (await repo.getPaycheck('2026-12-04'))?.items ?? [];

    expect(pastItems.some((i) => i.name === 'Transit Pass')).toBe(false);
    expect(currentItems.some((i) => i.name === 'Transit Pass')).toBe(true);
    expect(futureItems.some((i) => i.name === 'Transit Pass')).toBe(true);
    expect(store.getState().presets.filter((p) => p.name === 'Transit Pass')).toHaveLength(1);
  });

  it('deduplicates presets by (slot, normalizedName) and supports switching/clearing presets', async () => {
    const { store, actions } = setup();
    await actions.initialize('2026-11-06');
    await actions.ensurePaycheckLoaded('2026-11-06', '2026-11-06');

    // Save a bill whose name matches an existing slot-A preset with different casing/spacing
    await actions.savePaycheckItem(
      '2026-11-06',
      {
        name: '  phone & internet ',
        category: 'bill',
        valueMode: 'fixed',
        value: 95,
        icon: 'wifi',
        color: 'Sky',
      },
      true,
    );
    expect(store.getState().presets.filter((p) => p.slot === 'A')).toHaveLength(2);
    expect(
      store.getState().presets.find((p) => p.id === 'preset-a-phone-internet')?.value,
    ).toBe(95);

    // Switch Check A to Load Check B presets, then clear
    await actions.applyPresetSlot('2026-11-06', 'B');
    expect(store.getState().items.map((i) => i.name)).toEqual([
      'Rent',
      'Utilities',
      'Groceries',
    ]);

    await actions.clearPaycheckItems('2026-11-06');
    expect(store.getState().items).toEqual([]);
  });

  it('ignores stale paycheck loads and keeps state unchanged on repository errors', async () => {
    const { repo, store, actions } = setup();
    await actions.initialize('2026-11-06');
    await actions.ensurePaycheckLoaded('2026-11-06', '2026-11-06');

    let finishFirst: ((val: LoadedPaycheck | null) => void) | undefined;
    const pendingFirst = new Promise<LoadedPaycheck | null>((resolve) => {
      finishFirst = resolve;
    });
    jest.spyOn(repo, 'getPaycheck').mockReturnValueOnce(pendingFirst);

    const firstLoad = actions.ensurePaycheckLoaded('2026-11-20', '2026-11-06');
    await Promise.resolve();
    await actions.ensurePaycheckLoaded('2026-12-04', '2026-11-06');

    finishFirst?.({
      paycheck: {
        paycheckKey: '2026-11-20',
        slot: 'B',
        amount: 2500,
        isCustomAmount: false,
        isInitialized: true,
      },
      items: [],
    });
    await firstLoad;

    expect(store.getState().paycheck?.paycheckKey).toBe('2026-12-04');

    const beforeAmount = store.getState().paycheck?.amount;
    jest.spyOn(repo, 'updatePaycheck').mockRejectedValueOnce(new Error('disk full'));
    await expect(actions.updatePaycheckAmount('2026-12-04', 9999, false)).rejects.toThrow(
      'disk full',
    );
    expect(store.getState().paycheck?.amount).toBe(beforeAmount);

    jest.spyOn(repo, 'getPaycheck').mockRejectedValueOnce(new Error('read failed'));
    await actions.ensurePaycheckLoaded('2026-12-18', '2026-11-06');
    expect(store.getState().status).toBe('error');
    expect(store.getState().error).toBe('read failed');
  });
});
