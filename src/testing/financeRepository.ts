import {
  getPaycheckSlotForDate,
  isFinanceBackup,
  normalizedName,
  type FinanceBackup,
  type FinancePreset,
  type FinanceRepository,
  type FinanceSettings,
  type LoadedPaycheck,
  type LocalDate,
  type Paycheck,
  type PaycheckItem,
} from '@/domain';

function nextSortOrder(items: readonly { sortOrder: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1;
}

export function fakeFinanceRepository(): FinanceRepository {
  let storedSettings: FinanceSettings | null = null;
  const presets = new Map<string, FinancePreset>();
  const paychecks = new Map<LocalDate, Paycheck>();
  const items = new Map<string, PaycheckItem>();

  function upsertPresetInternal(preset: FinancePreset): FinancePreset {
    const trimmedName = preset.name.trim();
    const byId = presets.get(preset.id);
    const bySlotName = [...presets.values()].find(
      (p) => p.slot === preset.slot && normalizedName(p.name) === normalizedName(trimmedName),
    );

    if (byId !== undefined && bySlotName !== undefined && bySlotName.id !== byId.id) {
      if (bySlotName.isActive) {
        throw new Error('A preset with that name already exists for this check');
      }
      presets.delete(bySlotName.id);
    }

    const targetId = byId?.id ?? bySlotName?.id ?? preset.id;
    const saved: FinancePreset = {
      ...preset,
      id: targetId,
      name: trimmedName,
      isActive: true,
    };
    presets.set(targetId, saved);
    return saved;
  }

  function itemsForPaycheck(paycheckKey: LocalDate): PaycheckItem[] {
    return [...items.values()]
      .filter((item) => item.paycheckKey === paycheckKey)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  return {
    getOrCreateSettings(defaults) {
      if (storedSettings === null) {
        storedSettings = defaults;
      }
      return Promise.resolve(storedSettings);
    },

    updateSettings(settings) {
      storedSettings = settings;
      return Promise.resolve();
    },

    seedPresetsIfEmpty(seeds) {
      if (presets.size === 0) {
        for (const seed of seeds) {
          upsertPresetInternal(seed);
        }
      }
      return Promise.resolve(
        [...presets.values()]
          .filter((p) => p.isActive)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      );
    },

    getActivePresets() {
      return Promise.resolve(
        [...presets.values()]
          .filter((p) => p.isActive)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      );
    },

    upsertPreset(preset) {
      return Promise.resolve(upsertPresetInternal(preset));
    },

    deactivatePreset(id) {
      const existing = presets.get(id);
      if (existing !== undefined) {
        presets.set(id, { ...existing, isActive: false });
      }
      return Promise.resolve();
    },

    getPaycheck(paycheckKey): Promise<LoadedPaycheck | null> {
      const paycheck = paychecks.get(paycheckKey);
      if (paycheck === undefined) {
        return Promise.resolve(null);
      }
      return Promise.resolve({
        paycheck,
        items: itemsForPaycheck(paycheckKey),
      });
    },

    saveNewPaycheck(paycheck, newItems) {
      const existing = paychecks.get(paycheck.paycheckKey);
      if (existing !== undefined && existing.isInitialized) {
        return Promise.resolve({
          paycheck: existing,
          items: itemsForPaycheck(paycheck.paycheckKey),
        });
      }
      paychecks.set(paycheck.paycheckKey, paycheck);
      for (const existingItem of itemsForPaycheck(paycheck.paycheckKey)) {
        items.delete(existingItem.id);
      }
      for (const item of newItems) {
        items.set(item.id, item);
      }
      return Promise.resolve({
        paycheck,
        items: itemsForPaycheck(paycheck.paycheckKey),
      });
    },

    updatePaycheck(paycheck) {
      paychecks.set(paycheck.paycheckKey, paycheck);
      return Promise.resolve();
    },

    replacePaycheckItems(paycheckKey, nextItems) {
      for (const existingItem of itemsForPaycheck(paycheckKey)) {
        items.delete(existingItem.id);
      }
      for (const item of nextItems) {
        items.set(item.id, item);
      }
      return Promise.resolve();
    },

    upsertItem(item) {
      items.set(item.id, item);
      return Promise.resolve();
    },

    setItemPaid(id, isPaid) {
      const existing = items.get(id);
      if (existing !== undefined) {
        items.set(id, { ...existing, isPaid });
      }
      return Promise.resolve();
    },

    deleteItem(id) {
      items.delete(id);
      return Promise.resolve();
    },

    updateFutureUncustomizedPaycheckAmounts(fromPaycheckKey, amount) {
      for (const [key, paycheck] of paychecks.entries()) {
        if (key > fromPaycheckKey && !paycheck.isCustomAmount) {
          paychecks.set(key, { ...paycheck, amount });
        }
      }
      return Promise.resolve();
    },

    syncPresetToFuturePaychecks(preset, afterPaycheckKey, createId, insertMissing) {
      for (const [key, futurePaycheck] of paychecks.entries()) {
        if (key <= afterPaycheckKey || !futurePaycheck.isInitialized) {
          continue;
        }
        const existingItems = itemsForPaycheck(key);
        const byPreset = existingItems.find((item) => item.presetId === preset.id);
        if (byPreset !== undefined) {
          items.set(byPreset.id, {
            ...byPreset,
            name: preset.name,
            category: preset.category,
            valueMode: preset.valueMode,
            value: preset.value,
            icon: preset.icon,
            color: preset.color,
          });
          continue;
        }
        if (!insertMissing || (preset.slot !== 'ALL' && preset.slot !== futurePaycheck.slot)) {
          continue;
        }
        const byName = existingItems.find(
          (item) => normalizedName(item.name) === normalizedName(preset.name),
        );
        if (byName !== undefined) {
          items.set(byName.id, {
            ...byName,
            presetId: preset.id,
            name: preset.name,
            category: preset.category,
            valueMode: preset.valueMode,
            value: preset.value,
            icon: preset.icon,
            color: preset.color,
          });
          continue;
        }
        const id = createId();
        items.set(id, {
          id,
          paycheckKey: key,
          presetId: preset.id,
          name: preset.name,
          category: preset.category,
          valueMode: preset.valueMode,
          value: preset.value,
          icon: preset.icon,
          color: preset.color,
          isPaid: false,
          sortOrder: nextSortOrder(existingItems),
        });
      }
      return Promise.resolve();
    },

    reanchorFuturePaychecks(anchorPaydayDate, fromPaycheckKey) {
      for (const [key, paycheck] of paychecks.entries()) {
        if (key >= fromPaycheckKey) {
          const nextSlot = getPaycheckSlotForDate(anchorPaydayDate, key);
          if (nextSlot !== paycheck.slot) {
            paychecks.set(key, { ...paycheck, slot: nextSlot });
          }
        }
      }
      return Promise.resolve();
    },

    backup() {
      return Promise.resolve({
        settings: storedSettings,
        presets: [...presets.values()].sort((a, b) => a.sortOrder - b.sortOrder),
        paychecks: [...paychecks.values()],
        items: [...items.values()].sort((a, b) => a.sortOrder - b.sortOrder),
      });
    },

    restore(data: FinanceBackup) {
      if (!isFinanceBackup(data)) {
        return Promise.reject(new Error('Invalid finance backup'));
      }
      storedSettings = data.settings;
      presets.clear();
      paychecks.clear();
      items.clear();
      for (const p of data.presets) {
        presets.set(p.id, p);
      }
      for (const c of data.paychecks) {
        paychecks.set(c.paycheckKey, c);
      }
      for (const item of data.items) {
        items.set(item.id, item);
      }
      return Promise.resolve();
    },
  };
}
