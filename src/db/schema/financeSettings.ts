import { real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const financeSettings = sqliteTable('finance_settings', {
  id: text('id').primaryKey(),
  anchorPaydayDate: text('anchor_payday_date').notNull(),
  defaultPaycheckAmount: real('default_paycheck_amount').notNull(),
});
