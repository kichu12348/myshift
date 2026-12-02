import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { financeCheckTemplates } from './financeCheckTemplates';

export const financeTemplateItems = sqliteTable(
  'finance_template_items',
  {
    id: text('id').primaryKey(),
    templateId: text('template_id')
      .notNull()
      .references(() => financeCheckTemplates.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    category: text('category', {
      enum: ['bill', 'remittance', 'savings', 'deduction', 'other'],
    }).notNull(),
    valueMode: text('value_mode', { enum: ['fixed', 'percentage'] }).notNull(),
    value: real('value').notNull(),
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    sortOrder: integer('sort_order').notNull(),
  },
  (table) => [index('finance_template_items_template_id_idx').on(table.templateId)],
);
