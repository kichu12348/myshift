import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { financeChecks } from './financeChecks';

export const financeCheckItems = sqliteTable(
  'finance_check_items',
  {
    id: text('id').primaryKey(),
    checkId: text('check_id')
      .notNull()
      .references(() => financeChecks.id, { onDelete: 'cascade' }),
    templateItemId: text('template_item_id'),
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
  (table) => [index('finance_check_items_check_id_idx').on(table.checkId)],
);
