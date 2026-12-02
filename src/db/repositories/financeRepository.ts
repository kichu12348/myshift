import { and, asc, eq, gt, gte } from 'drizzle-orm';
import {
  getPaycheckSlotForDate,
  isFinanceBackup,
  isFinancePreset,
  isFinanceSettings,
  isPaycheck,
  isPaycheckItem,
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
import type { AppDatabase } from '../client';
import { DataIntegrityError } from '../errors';
import { financePaycheckItems, financePaychecks, financePresets, financeSettings } from '../schema';

type Transaction = Parameters<Parameters<AppDatabase['transaction']>[0]>[0];

function checked<T>(value: unknown, guard: (v: unknown) => v is T, table: string, id: string): T {
  if (!guard(value)) {
    throw new DataIntegrityError(table, id, 'Invalid finance record');
  }
  return value;
}

export function mapFinanceSettings(row: typeof financeSettings.$inferSelect): FinanceSettings {
  return checked(row, isFinanceSettings, 'finance_settings', row.id);
}

export function mapFinancePreset(row: typeof financePresets.$inferSelect): FinancePreset {
  return checked(row, isFinancePreset, 'finance_presets', row.id);
}

export function mapPaycheck(row: typeof financePaychecks.$inferSelect): Paycheck {
  return checked(row, isPaycheck, 'finance_paychecks', row.paycheckKey);
}

export function mapPaycheckItem(row: typeof financePaycheckItems.$inferSelect): PaycheckItem {
  return checked(row, isPaycheckItem, 'finance_paycheck_items', row.id);
}

function upsertPresetInTx(tx: Transaction, preset: FinancePreset): FinancePreset {
  const trimmedName = preset.name.trim();
  const rows = tx.select().from(financePresets).all();
  const byId = rows.find((row) => row.id === preset.id);
  const bySlotName = rows.find(
    (row) => row.slot === preset.slot && normalizedName(row.name) === normalizedName(trimmedName),
  );

  if (byId !== undefined && bySlotName !== undefined && bySlotName.id !== byId.id) {
    if (bySlotName.isActive) {
      throw new Error('A preset with that name already exists for this check');
    }
    tx.delete(financePresets).where(eq(financePresets.id, bySlotName.id)).run();
  }

  const targetId = byId?.id ?? bySlotName?.id ?? preset.id;
  const value: FinancePreset = {
    ...preset,
    id: targetId,
    name: trimmedName,
    isActive: true,
  };

  tx.insert(financePresets)
    .values(value)
    .onConflictDoUpdate({ target: financePresets.id, set: value })
    .run();
  return value;
}

function readPaycheckInTx(tx: Transaction, paycheckKey: LocalDate): LoadedPaycheck | null {
  const row = tx
    .select()
    .from(financePaychecks)
    .where(eq(financePaychecks.paycheckKey, paycheckKey))
    .get();
  if (row === undefined) {
    return null;
  }
  const items = tx
    .select()
    .from(financePaycheckItems)
    .where(eq(financePaycheckItems.paycheckKey, paycheckKey))
    .orderBy(asc(financePaycheckItems.sortOrder))
    .all()
    .map(mapPaycheckItem);

  return { paycheck: mapPaycheck(row), items };
}

function nextSortOrder(items: readonly { sortOrder: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1;
}

function syncPresetIntoFuturePaycheck(
  tx: Transaction,
  futurePaycheck: Paycheck,
  preset: FinancePreset,
  createId: () => string,
  insertMissing: boolean,
): void {
  const existingItems = tx
    .select()
    .from(financePaycheckItems)
    .where(eq(financePaycheckItems.paycheckKey, futurePaycheck.paycheckKey))
    .all()
    .map(mapPaycheckItem);

  const byPreset = existingItems.find((item) => item.presetId === preset.id);
  if (byPreset !== undefined) {
    tx.update(financePaycheckItems)
      .set({
        name: preset.name,
        category: preset.category,
        valueMode: preset.valueMode,
        value: preset.value,
        icon: preset.icon,
        color: preset.color,
      })
      .where(eq(financePaycheckItems.id, byPreset.id))
      .run();
    return;
  }

  if (!insertMissing || (preset.slot !== 'ALL' && preset.slot !== futurePaycheck.slot)) {
    return;
  }

  const byName = existingItems.find(
    (item) => normalizedName(item.name) === normalizedName(preset.name),
  );
  if (byName !== undefined) {
    tx.update(financePaycheckItems)
      .set({
        presetId: preset.id,
        name: preset.name,
        category: preset.category,
        valueMode: preset.valueMode,
        value: preset.value,
        icon: preset.icon,
        color: preset.color,
      })
      .where(eq(financePaycheckItems.id, byName.id))
      .run();
    return;
  }

  tx.insert(financePaycheckItems)
    .values({
      id: createId(),
      paycheckKey: futurePaycheck.paycheckKey,
      presetId: preset.id,
      name: preset.name,
      category: preset.category,
      valueMode: preset.valueMode,
      value: preset.value,
      icon: preset.icon,
      color: preset.color,
      isPaid: false,
      sortOrder: nextSortOrder(existingItems),
    })
    .run();
}

export function createFinanceRepository(db: AppDatabase): FinanceRepository {
  // Expo SQLite transactions must complete synchronously inside the callback.
  function transaction<T>(operation: (tx: Transaction) => T): Promise<T> {
    return Promise.resolve().then(() => db.transaction(operation));
  }

  return {
    getOrCreateSettings(defaults) {
      return transaction((tx) => {
        const existing = tx
          .select()
          .from(financeSettings)
          .where(eq(financeSettings.id, 'default'))
          .get();
        if (existing !== undefined) {
          return mapFinanceSettings(existing);
        }
        tx.insert(financeSettings).values(defaults).run();
        return defaults;
      });
    },

    async updateSettings(nextSettings) {
      await db
        .insert(financeSettings)
        .values(nextSettings)
        .onConflictDoUpdate({ target: financeSettings.id, set: nextSettings });
    },

    seedPresetsIfEmpty(seeds) {
      return transaction((tx) => {
        const hasAny = tx.select({ id: financePresets.id }).from(financePresets).limit(1).get();
        if (hasAny === undefined) {
          for (const seed of seeds) {
            upsertPresetInTx(tx, seed);
          }
        }
        return tx
          .select()
          .from(financePresets)
          .where(eq(financePresets.isActive, true))
          .orderBy(asc(financePresets.sortOrder))
          .all()
          .map(mapFinancePreset);
      });
    },

    async getActivePresets() {
      const rows = await db
        .select()
        .from(financePresets)
        .where(eq(financePresets.isActive, true))
        .orderBy(asc(financePresets.sortOrder));
      return rows.map(mapFinancePreset);
    },

    upsertPreset(preset) {
      return transaction((tx) => upsertPresetInTx(tx, preset));
    },

    async deactivatePreset(id) {
      await db.update(financePresets).set({ isActive: false }).where(eq(financePresets.id, id));
    },

    getPaycheck(paycheckKey) {
      return transaction((tx) => readPaycheckInTx(tx, paycheckKey));
    },

    saveNewPaycheck(paycheck, items) {
      return transaction((tx) => {
        const existing = readPaycheckInTx(tx, paycheck.paycheckKey);
        if (existing !== null && existing.paycheck.isInitialized) {
          return existing;
        }
        tx.insert(financePaychecks)
          .values(paycheck)
          .onConflictDoUpdate({ target: financePaychecks.paycheckKey, set: paycheck })
          .run();
        if (items.length > 0) {
          tx.delete(financePaycheckItems)
            .where(eq(financePaycheckItems.paycheckKey, paycheck.paycheckKey))
            .run();
          tx.insert(financePaycheckItems)
            .values([...items])
            .run();
        }
        const saved = readPaycheckInTx(tx, paycheck.paycheckKey);
        if (saved === null) {
          throw new Error('Failed to load newly saved paycheck');
        }
        return saved;
      });
    },

    async updatePaycheck(paycheck) {
      await db
        .update(financePaychecks)
        .set({
          slot: paycheck.slot,
          amount: paycheck.amount,
          isCustomAmount: paycheck.isCustomAmount,
          isInitialized: paycheck.isInitialized,
        })
        .where(eq(financePaychecks.paycheckKey, paycheck.paycheckKey));
    },

    replacePaycheckItems(paycheckKey, items) {
      return transaction((tx) => {
        tx.delete(financePaycheckItems)
          .where(eq(financePaycheckItems.paycheckKey, paycheckKey))
          .run();
        if (items.length > 0) {
          tx.insert(financePaycheckItems)
            .values([...items])
            .run();
        }
      });
    },

    async upsertItem(item) {
      await db
        .insert(financePaycheckItems)
        .values(item)
        .onConflictDoUpdate({ target: financePaycheckItems.id, set: item });
    },

    async setItemPaid(id, isPaid) {
      await db
        .update(financePaycheckItems)
        .set({ isPaid })
        .where(eq(financePaycheckItems.id, id));
    },

    async deleteItem(id) {
      await db.delete(financePaycheckItems).where(eq(financePaycheckItems.id, id));
    },

    async updateFutureUncustomizedPaycheckAmounts(fromPaycheckKey, amount) {
      await db
        .update(financePaychecks)
        .set({ amount })
        .where(
          and(
            gt(financePaychecks.paycheckKey, fromPaycheckKey),
            eq(financePaychecks.isCustomAmount, false),
          ),
        );
    },

    syncPresetToFuturePaychecks(preset, afterPaycheckKey, createId, insertMissing) {
      return transaction((tx) => {
        const futurePaychecks = tx
          .select()
          .from(financePaychecks)
          .where(
            and(
              gt(financePaychecks.paycheckKey, afterPaycheckKey),
              eq(financePaychecks.isInitialized, true),
            ),
          )
          .all()
          .map(mapPaycheck);

        for (const futurePaycheck of futurePaychecks) {
          syncPresetIntoFuturePaycheck(tx, futurePaycheck, preset, createId, insertMissing);
        }
      });
    },

    reanchorFuturePaychecks(anchorPaydayDate, fromPaycheckKey) {
      return transaction((tx) => {
        const rows = tx
          .select()
          .from(financePaychecks)
          .where(gte(financePaychecks.paycheckKey, fromPaycheckKey))
          .all()
          .map(mapPaycheck);
        for (const row of rows) {
          const nextSlot = getPaycheckSlotForDate(anchorPaydayDate, row.paycheckKey);
          if (nextSlot !== row.slot) {
            tx.update(financePaychecks)
              .set({ slot: nextSlot })
              .where(eq(financePaychecks.paycheckKey, row.paycheckKey))
              .run();
          }
        }
      });
    },

    backup() {
      return transaction((tx) => {
        const settingsRow = tx
          .select()
          .from(financeSettings)
          .where(eq(financeSettings.id, 'default'))
          .get();
        return {
          settings: settingsRow !== undefined ? mapFinanceSettings(settingsRow) : null,
          presets: tx
            .select()
            .from(financePresets)
            .orderBy(asc(financePresets.sortOrder))
            .all()
            .map(mapFinancePreset),
          paychecks: tx.select().from(financePaychecks).all().map(mapPaycheck),
          items: tx
            .select()
            .from(financePaycheckItems)
            .orderBy(asc(financePaycheckItems.sortOrder))
            .all()
            .map(mapPaycheckItem),
        };
      });
    },

    async restore(data: FinanceBackup) {
      if (!isFinanceBackup(data)) {
        throw new Error('Invalid finance backup');
      }
      await transaction((tx) => {
        tx.delete(financePaycheckItems).run();
        tx.delete(financePaychecks).run();
        tx.delete(financePresets).run();
        tx.delete(financeSettings).run();

        if (data.settings !== null) {
          tx.insert(financeSettings).values(data.settings).run();
        }
        if (data.presets.length > 0) {
          tx.insert(financePresets)
            .values([...data.presets])
            .run();
        }
        if (data.paychecks.length > 0) {
          tx.insert(financePaychecks)
            .values([...data.paychecks])
            .run();
        }
        if (data.items.length > 0) {
          tx.insert(financePaycheckItems)
            .values([...data.items])
            .run();
        }
      });
    },
  };
}
