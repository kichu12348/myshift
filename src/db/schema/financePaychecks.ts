import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const financePaychecks = sqliteTable('finance_paychecks', {
  paycheckKey: text('paycheck_key').primaryKey(),
  slot: text('slot', { enum: ['A', 'B', 'C'] }).notNull(),
  amount: real('amount').notNull(),
  isCustomAmount: integer('is_custom_amount', { mode: 'boolean' }).notNull().default(false),
  isInitialized: integer('is_initialized', { mode: 'boolean' }).notNull().default(false),
});
