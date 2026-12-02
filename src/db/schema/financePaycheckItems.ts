import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { financePaychecks } from './financePaychecks';

export const financePaycheckItems = sqliteTable(
  'finance_paycheck_items',
  {
    id: text('id').primaryKey(),
    paycheckKey: text('paycheck_key')
      .notNull()
      .references(() => financePaychecks.paycheckKey, { onDelete: 'cascade' }),
    presetId: text('preset_id'),
    name: text('name').notNull(),
    category: text('category', {
      enum: ['bill', 'remittance', 'savings', 'deduction', 'other'],
    }).notNull(),
    valueMode: text('value_mode', { enum: ['fixed', 'percentage'] }).notNull(),
    value: real('value').notNull(),
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    isPaid: integer('is_paid', { mode: 'boolean' }).notNull().default(false),
    sortOrder: integer('sort_order').notNull(),
  },
  (table) => [index('finance_paycheck_items_paycheck_key_idx').on(table.paycheckKey)],
);
