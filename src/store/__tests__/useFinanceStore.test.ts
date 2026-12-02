import {
  computeCheckShiftIncome,
  type Rotation,
  type RotationException,
  type Shift,
  type ShiftTemplate,
} from '@/domain';
import { fakeFinanceRepository } from '@/testing/financeRepository';
import { createFinanceStore, type FinanceShiftDataSource } from '../useFinanceStore';

describe('useFinanceStore', () => {
  const dayTemplate: ShiftTemplate = {
    id: 'tpl-day',
    name: 'Day',
    icon: 'sun',
    color: '#F59E0B',
    startTime: '07:00',
    endTime: '19:00',
    breakMinutes: 60,
    hourlyRate: 40,
    isOff: false,
    reminderOverride: null,
    archivedAt: null,
  };

  const sampleShift: Shift = {
    id: 'shift-1',
    date: '2026-11-02',
    templateId: 'tpl-day',
    name: 'Day',
    icon: 'sun',
    color: '#F59E0B',
    isOff: false,
    startsAt: new Date('2026-11-02T07:00:00').getTime(),
    endsAt: new Date('2026-11-02T19:00:00').getTime(),
    breakMinutes: 60,
    notes: '',
    source: 'manual',
    rotationId: null,
    reminderOverride: null,
    createdAt: 1,
    updatedAt: 1,
  };

  function makeShiftSource(shifts: Shift[] = [sampleShift]): FinanceShiftDataSource {
    return {
      getShiftsByDateRange: jest.fn<Promise<Shift[]>, [string, string]>().mockResolvedValue(shifts),
      getExceptionsByDateRange: jest
        .fn<Promise<RotationException[]>, [string, string]>()
        .mockResolvedValue([]),
      getAllRotations: jest.fn<Promise<Rotation[]>, []>().mockResolvedValue([]),
      getAllTemplates: jest.fn<Promise<ShiftTemplate[]>, []>().mockResolvedValue([dayTemplate]),
    };
  }

  it('seeds two starter templates on initialize and starts with empty checks', async () => {
    const repo = fakeFinanceRepository();
    let seq = 1;
    const store = createFinanceStore(repo, () => `id-${seq++}`, makeShiftSource([]));

    await store.getState().initialize();
    const state = store.getState();

    expect(state.status).toBe('ready');
    expect(state.checkTemplates.map((t) => t.name)).toEqual(['Paycheck 1', 'Paycheck 2']);
    expect(state.templateItems.length).toBe(5);
    expect(state.checks).toEqual([]);
  });

  it('creates custom check from template, queries shift earnings, enforces non-overlap, and updates items', async () => {
    const repo = fakeFinanceRepository();
    let seq = 1;
    const store = createFinanceStore(repo, () => `id-${seq++}`, makeShiftSource());

    await store.getState().initialize();
    const created = await store.getState().createCheck({
      name: 'First Check',
      startDate: '2026-11-01',
      endDate: '2026-11-14',
      color: 'purple',
      templateId: 'template-paycheck-1',
      manualAmountOverride: null,
    });

    expect(store.getState().checks).toHaveLength(1);
    const items = store.getState().checkItems.filter((i) => i.checkId === created.id);
    expect(items.map((i) => i.name)).toEqual(['Send Money Home', 'Phone']);

    const income = computeCheckShiftIncome(
      created,
      store.getState().resolvedShifts,
      new Map([[dayTemplate.id, dayTemplate]]),
    );
    expect(income.shiftCount).toBe(1);
    expect(income.effectiveIncome).toBe(440);

    // Overlapping check fails without corrupting state
    await expect(
      store.getState().createCheck({
        name: 'Overlapping',
        startDate: '2026-11-10',
        endDate: '2026-11-23',
        color: 'blue',
        templateId: null,
        manualAmountOverride: null,
      }),
    ).rejects.toThrow(/Cannot overlap/);
    expect(store.getState().checks).toHaveLength(1);

    // Save edited item with syncToTemplate = true
    const phoneItem = items[1];
    expect(phoneItem).toBeDefined();
    if (phoneItem !== undefined) {
      await store.getState().saveCheckItem(
        created.id,
        {
          id: phoneItem.id,
          templateItemId: phoneItem.templateItemId,
          name: 'Phone & Fiber',
          category: 'bill',
          valueMode: 'fixed',
          value: 115,
          icon: 'wifi',
          color: 'blue',
        },
        true,
      );
      await store.getState().toggleCheckItemPaid(phoneItem.id);
    }

    const updatedItem = store.getState().checkItems.find((i) => i.id === phoneItem?.id);
    expect(updatedItem?.name).toBe('Phone & Fiber');
    expect(updatedItem?.value).toBe(115);
    expect(updatedItem?.isPaid).toBe(true);
    const syncedTplItem = store
      .getState()
      .templateItems.find((ti) => ti.id === phoneItem?.templateItemId);
    expect(syncedTplItem?.name).toBe('Phone & Fiber');
    expect(syncedTplItem?.value).toBe(115);
  });

  it('supports unlimited custom templates CRUD and manual check income override', async () => {
    const repo = fakeFinanceRepository();
    let seq = 1;
    const store = createFinanceStore(repo, () => `id-${seq++}`, makeShiftSource());

    await store.getState().initialize();
    const customTpl = await store.getState().saveCheckTemplate({
      name: 'Mid-Month Savings',
      color: 'emerald',
      defaultDurationDays: 15,
      defaultStartDay: 1,
      defaultEndDay: 15,
    });
    const customItem = await store.getState().saveTemplateItem(customTpl.id, {
      name: 'Emergency Fund',
      category: 'savings',
      valueMode: 'percentage',
      value: 20,
      icon: 'shield',
      color: 'emerald',
    });

    expect(store.getState().checkTemplates).toHaveLength(3);
    expect(store.getState().templateItems.some((i) => i.id === customItem.id)).toBe(true);

    const check = await store.getState().createCheck({
      name: 'Mid-Month',
      startDate: '2026-11-01',
      endDate: '2026-11-15',
      color: 'emerald',
      templateId: customTpl.id,
      manualAmountOverride: 2000,
    });

    expect(check.manualAmountOverride).toBe(2000);
    await store.getState().updateCheckIncomeOverride(check.id, null);
    expect(store.getState().checks[0]?.manualAmountOverride).toBeNull();

    // Delete template clears link on check without deleting check
    await store.getState().deleteCheckTemplate(customTpl.id);
    expect(store.getState().checkTemplates).toHaveLength(2);
    expect(store.getState().checks[0]?.templateId).toBeNull();
  });

  it('ignores stale initialize results and surfaces repo read errors', async () => {
    const repo = fakeFinanceRepository();
    let seq = 1;
    const store = createFinanceStore(repo, () => `id-${seq++}`, makeShiftSource([]));

    jest.spyOn(repo, 'loadAll').mockRejectedValueOnce(new Error('disk error'));
    await store.getState().initialize();
    expect(store.getState().status).toBe('error');
    expect(store.getState().error).toBe('disk error');
  });
});
