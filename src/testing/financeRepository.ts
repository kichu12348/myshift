import {
  findOverlappingCheck,
  isFinanceBackup,
  isValidDateRange,
  sortChecksChronologically,
  type FinanceBackup,
  type FinanceCheck,
  type FinanceCheckItem,
  type FinanceCheckTemplate,
  type FinanceRepository,
  type FinanceTemplateItem,
} from '@/domain';

export function fakeFinanceRepository(): FinanceRepository {
  const templates = new Map<string, FinanceCheckTemplate>();
  const templateItems = new Map<string, FinanceTemplateItem>();
  const checks = new Map<string, FinanceCheck>();
  const checkItems = new Map<string, FinanceCheckItem>();

  function snapshot(): FinanceBackup {
    return {
      checkTemplates: [...templates.values()].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
      ),
      templateItems: [...templateItems.values()].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id),
      ),
      checks: sortChecksChronologically([...checks.values()]),
      checkItems: [...checkItems.values()].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id),
      ),
    };
  }

  function assertNonOverlapping(check: FinanceCheck): void {
    if (!isValidDateRange(check.startDate, check.endDate)) {
      throw new Error('End date cannot be earlier than start date');
    }
    const conflict = findOverlappingCheck(
      check.startDate,
      check.endDate,
      [...checks.values()],
      check.id,
    );
    if (conflict !== null) {
      throw new Error(
        `Overlaps with "${conflict.name}" (${conflict.startDate} – ${conflict.endDate})`,
      );
    }
  }

  return {
    seedTemplatesIfEmpty(seedTemplates, seedItems) {
      if (templates.size === 0) {
        for (const t of seedTemplates) {
          templates.set(t.id, t);
        }
        for (const item of seedItems) {
          templateItems.set(item.id, item);
        }
      }
      return Promise.resolve();
    },

    loadAll() {
      return Promise.resolve(snapshot());
    },

    upsertCheckTemplate(template) {
      const cleaned: FinanceCheckTemplate = { ...template, name: template.name.trim() };
      templates.set(cleaned.id, cleaned);
      return Promise.resolve(cleaned);
    },

    deleteCheckTemplate(id) {
      templates.delete(id);
      const removedItemIds = new Set<string>();
      for (const [itemId, item] of templateItems.entries()) {
        if (item.templateId === id) {
          templateItems.delete(itemId);
          removedItemIds.add(itemId);
        }
      }
      for (const [checkId, check] of checks.entries()) {
        if (check.templateId === id) {
          checks.set(checkId, { ...check, templateId: null });
        }
      }
      for (const [itemId, item] of checkItems.entries()) {
        if (item.templateItemId !== null && removedItemIds.has(item.templateItemId)) {
          checkItems.set(itemId, { ...item, templateItemId: null });
        }
      }
      return Promise.resolve();
    },

    upsertTemplateItem(item) {
      const cleaned: FinanceTemplateItem = { ...item, name: item.name.trim() };
      templateItems.set(cleaned.id, cleaned);
      return Promise.resolve(cleaned);
    },

    deleteTemplateItem(id) {
      templateItems.delete(id);
      for (const [itemId, item] of checkItems.entries()) {
        if (item.templateItemId === id) {
          checkItems.set(itemId, { ...item, templateItemId: null });
        }
      }
      return Promise.resolve();
    },

    insertCheckWithItems(check, items) {
      const cleaned: FinanceCheck = { ...check, name: check.name.trim() };
      assertNonOverlapping(cleaned);
      checks.set(cleaned.id, cleaned);
      for (const item of items) {
        checkItems.set(item.id, { ...item, name: item.name.trim() });
      }
      return Promise.resolve();
    },

    updateCheck(check) {
      const cleaned: FinanceCheck = { ...check, name: check.name.trim() };
      assertNonOverlapping(cleaned);
      checks.set(cleaned.id, cleaned);
      return Promise.resolve();
    },

    deleteCheck(id) {
      checks.delete(id);
      for (const [itemId, item] of checkItems.entries()) {
        if (item.checkId === id) {
          checkItems.delete(itemId);
        }
      }
      return Promise.resolve();
    },

    upsertCheckItem(item) {
      const cleaned: FinanceCheckItem = { ...item, name: item.name.trim() };
      checkItems.set(cleaned.id, cleaned);
      return Promise.resolve(cleaned);
    },

    setCheckItemPaid(id, isPaid) {
      const existing = checkItems.get(id);
      if (existing !== undefined) {
        checkItems.set(id, { ...existing, isPaid });
      }
      return Promise.resolve();
    },

    deleteCheckItem(id) {
      checkItems.delete(id);
      return Promise.resolve();
    },

    backup() {
      return Promise.resolve(snapshot());
    },

    restore(data: FinanceBackup) {
      if (!isFinanceBackup(data)) {
        return Promise.reject(new Error('Invalid finance backup payload'));
      }
      templates.clear();
      templateItems.clear();
      checks.clear();
      checkItems.clear();
      for (const t of data.checkTemplates) templates.set(t.id, t);
      for (const i of data.templateItems) templateItems.set(i.id, i);
      for (const c of data.checks) checks.set(c.id, c);
      for (const i of data.checkItems) checkItems.set(i.id, i);
      return Promise.resolve();
    },
  };
}
