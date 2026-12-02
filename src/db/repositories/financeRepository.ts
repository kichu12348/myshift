import { asc, eq, inArray } from 'drizzle-orm';
import {
  findOverlappingCheck,
  isFinanceBackup,
  isFinanceCheck,
  isFinanceCheckItem,
  isFinanceCheckTemplate,
  isFinanceTemplateItem,
  isValidDateRange,
  sortChecksChronologically,
  type FinanceBackup,
  type FinanceCheck,
  type FinanceCheckItem,
  type FinanceCheckTemplate,
  type FinanceRepository,
  type FinanceTemplateItem,
} from '@/domain';
import type { AppDatabase } from '../client';
import { DataIntegrityError } from '../errors';
import {
  financeCheckItems,
  financeCheckTemplates,
  financeChecks,
  financeTemplateItems,
} from '../schema';

type Transaction = Parameters<Parameters<AppDatabase['transaction']>[0]>[0];

function checked<T>(value: unknown, guard: (v: unknown) => v is T, table: string, id: string): T {
  if (!guard(value)) {
    throw new DataIntegrityError(table, id, 'Invalid finance record');
  }
  return value;
}

export function mapFinanceCheckTemplate(
  row: typeof financeCheckTemplates.$inferSelect,
): FinanceCheckTemplate {
  return checked(row, isFinanceCheckTemplate, 'finance_check_templates', row.id);
}

export function mapFinanceTemplateItem(
  row: typeof financeTemplateItems.$inferSelect,
): FinanceTemplateItem {
  return checked(row, isFinanceTemplateItem, 'finance_template_items', row.id);
}

export function mapFinanceCheck(row: typeof financeChecks.$inferSelect): FinanceCheck {
  return checked(row, isFinanceCheck, 'finance_checks', row.id);
}

export function mapFinanceCheckItem(row: typeof financeCheckItems.$inferSelect): FinanceCheckItem {
  return checked(row, isFinanceCheckItem, 'finance_check_items', row.id);
}

function readAllInTx(tx: Transaction): FinanceBackup {
  const checkTemplates = tx
    .select()
    .from(financeCheckTemplates)
    .orderBy(asc(financeCheckTemplates.sortOrder), asc(financeCheckTemplates.name))
    .all()
    .map(mapFinanceCheckTemplate);

  const templateItems = tx
    .select()
    .from(financeTemplateItems)
    .orderBy(asc(financeTemplateItems.sortOrder), asc(financeTemplateItems.id))
    .all()
    .map(mapFinanceTemplateItem);

  const checks = sortChecksChronologically(
    tx.select().from(financeChecks).all().map(mapFinanceCheck),
  );

  const checkItems = tx
    .select()
    .from(financeCheckItems)
    .orderBy(asc(financeCheckItems.sortOrder), asc(financeCheckItems.id))
    .all()
    .map(mapFinanceCheckItem);

  return { checkTemplates, templateItems, checks, checkItems };
}

function assertNonOverlappingCheckInTx(tx: Transaction, check: FinanceCheck): void {
  if (!isValidDateRange(check.startDate, check.endDate)) {
    throw new Error('End date cannot be earlier than start date');
  }
  const existing = tx.select().from(financeChecks).all().map(mapFinanceCheck);
  const conflict = findOverlappingCheck(check.startDate, check.endDate, existing, check.id);
  if (conflict !== null) {
    throw new Error(
      `Overlaps with "${conflict.name}" (${conflict.startDate} – ${conflict.endDate})`,
    );
  }
}

export function createFinanceRepository(db: AppDatabase): FinanceRepository {
  // Expo SQLite transactions must complete synchronously inside the callback.
  function transaction<T>(operation: (tx: Transaction) => T): Promise<T> {
    return Promise.resolve().then(() => db.transaction(operation));
  }

  return {
    seedTemplatesIfEmpty(templates, items) {
      return transaction((tx) => {
        const hasAny = tx
          .select({ id: financeCheckTemplates.id })
          .from(financeCheckTemplates)
          .limit(1)
          .get();
        if (hasAny !== undefined) {
          return;
        }
        if (templates.length > 0) {
          tx.insert(financeCheckTemplates)
            .values([...templates])
            .run();
        }
        if (items.length > 0) {
          tx.insert(financeTemplateItems)
            .values([...items])
            .run();
        }
      });
    },

    loadAll() {
      return transaction((tx) => readAllInTx(tx));
    },

    upsertCheckTemplate(template) {
      return transaction((tx) => {
        const cleaned: FinanceCheckTemplate = {
          ...template,
          name: template.name.trim(),
        };
        tx.insert(financeCheckTemplates)
          .values(cleaned)
          .onConflictDoUpdate({ target: financeCheckTemplates.id, set: cleaned })
          .run();
        return cleaned;
      });
    },

    deleteCheckTemplate(id) {
      return transaction((tx) => {
        const itemRows = tx
          .select({ id: financeTemplateItems.id })
          .from(financeTemplateItems)
          .where(eq(financeTemplateItems.templateId, id))
          .all();
        const itemIds = itemRows.map((row) => row.id);

        tx.update(financeChecks)
          .set({ templateId: null })
          .where(eq(financeChecks.templateId, id))
          .run();

        if (itemIds.length > 0) {
          tx.update(financeCheckItems)
            .set({ templateItemId: null })
            .where(inArray(financeCheckItems.templateItemId, itemIds))
            .run();
        }

        tx.delete(financeCheckTemplates).where(eq(financeCheckTemplates.id, id)).run();
      });
    },

    upsertTemplateItem(item) {
      return transaction((tx) => {
        const cleaned: FinanceTemplateItem = { ...item, name: item.name.trim() };
        tx.insert(financeTemplateItems)
          .values(cleaned)
          .onConflictDoUpdate({ target: financeTemplateItems.id, set: cleaned })
          .run();
        return cleaned;
      });
    },

    deleteTemplateItem(id) {
      return transaction((tx) => {
        tx.update(financeCheckItems)
          .set({ templateItemId: null })
          .where(eq(financeCheckItems.templateItemId, id))
          .run();
        tx.delete(financeTemplateItems).where(eq(financeTemplateItems.id, id)).run();
      });
    },

    insertCheckWithItems(check, items) {
      return transaction((tx) => {
        const cleaned: FinanceCheck = { ...check, name: check.name.trim() };
        assertNonOverlappingCheckInTx(tx, cleaned);
        tx.insert(financeChecks).values(cleaned).run();
        if (items.length > 0) {
          tx.insert(financeCheckItems)
            .values(items.map((item) => ({ ...item, name: item.name.trim() })))
            .run();
        }
      });
    },

    updateCheck(check) {
      return transaction((tx) => {
        const cleaned: FinanceCheck = { ...check, name: check.name.trim() };
        assertNonOverlappingCheckInTx(tx, cleaned);
        tx.update(financeChecks)
          .set({
            name: cleaned.name,
            startDate: cleaned.startDate,
            endDate: cleaned.endDate,
            color: cleaned.color,
            templateId: cleaned.templateId,
            manualAmountOverride: cleaned.manualAmountOverride,
            sortOrder: cleaned.sortOrder,
          })
          .where(eq(financeChecks.id, cleaned.id))
          .run();
      });
    },

    async deleteCheck(id) {
      await db.delete(financeChecks).where(eq(financeChecks.id, id));
    },

    upsertCheckItem(item) {
      return transaction((tx) => {
        const cleaned: FinanceCheckItem = { ...item, name: item.name.trim() };
        tx.insert(financeCheckItems)
          .values(cleaned)
          .onConflictDoUpdate({ target: financeCheckItems.id, set: cleaned })
          .run();
        return cleaned;
      });
    },

    async setCheckItemPaid(id, isPaid) {
      await db.update(financeCheckItems).set({ isPaid }).where(eq(financeCheckItems.id, id));
    },

    async deleteCheckItem(id) {
      await db.delete(financeCheckItems).where(eq(financeCheckItems.id, id));
    },

    backup() {
      return transaction((tx) => readAllInTx(tx));
    },

    restore(data) {
      if (!isFinanceBackup(data)) {
        return Promise.reject(new Error('Invalid finance backup payload'));
      }
      return transaction((tx) => {
        tx.delete(financeCheckItems).run();
        tx.delete(financeChecks).run();
        tx.delete(financeTemplateItems).run();
        tx.delete(financeCheckTemplates).run();

        if (data.checkTemplates.length > 0) {
          tx.insert(financeCheckTemplates)
            .values([...data.checkTemplates])
            .run();
        }
        if (data.templateItems.length > 0) {
          tx.insert(financeTemplateItems)
            .values([...data.templateItems])
            .run();
        }
        if (data.checks.length > 0) {
          tx.insert(financeChecks)
            .values([...data.checks])
            .run();
        }
        if (data.checkItems.length > 0) {
          tx.insert(financeCheckItems)
            .values([...data.checkItems])
            .run();
        }
      });
    },
  };
}
