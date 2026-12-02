import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const financeChecks = sqliteTable(
  'finance_checks',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    color: text('color').notNull(),
    templateId: text('template_id'),
    manualAmountOverride: real('manual_amount_override'),
    sortOrder: integer('sort_order').notNull(),
  },
  (table) => [index('finance_checks_start_date_idx').on(table.startDate)],
);
