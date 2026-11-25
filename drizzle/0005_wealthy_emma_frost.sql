ALTER TABLE `finance_templates` ADD `paycheck_slot` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `monthly_finance_configs` ADD `pay_frequency` text DEFAULT 'monthly' NOT NULL;--> statement-breakpoint
ALTER TABLE `monthly_finance_configs` ADD `anchor_payday_date` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `monthly_finance_configs` ADD `overtime_multiplier` real DEFAULT 1.5 NOT NULL;--> statement-breakpoint
ALTER TABLE `monthly_finance_configs` ADD `weekly_overtime_threshold_hours` real DEFAULT 40 NOT NULL;--> statement-breakpoint
ALTER TABLE `monthly_finance_configs` ADD `period_overrides` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `monthly_finance_entries` ADD `paycheck_slot` integer DEFAULT 1 NOT NULL;