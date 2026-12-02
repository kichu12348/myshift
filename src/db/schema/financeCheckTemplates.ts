import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const financeCheckTemplates = sqliteTable('finance_check_templates', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  color: text('color').notNull(),
  defaultDurationDays: integer('default_duration_days'),
  defaultStartDay: integer('default_start_day'),
  defaultEndDay: integer('default_end_day'),
  sortOrder: integer('sort_order').notNull(),
});
