import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const financePresets = sqliteTable('finance_presets', {
  id: text('id').primaryKey(),
  slot: text('slot', { enum: ['A', 'B', 'C', 'ALL'] }).notNull(),
  name: text('name').notNull(),
  category: text('category', {
    enum: ['bill', 'remittance', 'savings', 'deduction', 'other'],
  }).notNull(),
  valueMode: text('value_mode', { enum: ['fixed', 'percentage'] }).notNull(),
  value: real('value').notNull(),
  icon: text('icon').notNull(),
  color: text('color').notNull(),
  sortOrder: integer('sort_order').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});
