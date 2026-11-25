import { real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const monthlyFinanceConfigs = sqliteTable('monthly_finance_configs', {
  monthKey: text('month_key').primaryKey(),
  customStartDate: text('custom_start_date'),
  customEndDate: text('custom_end_date'),
  periodStartDate: text('period_start_date'),
  periodEndDate: text('period_end_date'),
  manualGrossOverride: real('manual_gross_override'),
  payFrequency: text('pay_frequency').notNull().default('monthly'),
  anchorPaydayDate: text('anchor_payday_date').notNull().default(''),
  overtimeMultiplier: real('overtime_multiplier').notNull().default(1.5),
  weeklyOvertimeThresholdHours: real('weekly_overtime_threshold_hours').notNull().default(40),
  periodOverridesByKey: text('period_overrides', { mode: 'json' })
    .$type<
      Record<
        string,
        {
          startDate?: string | null;
          endDate?: string | null;
          paydayDate?: string | null;
          manualGrossOverride?: number | null;
        }
      >
    >()
    .notNull()
    .default({}),
  notes: text('notes').notNull().default(''),
});
