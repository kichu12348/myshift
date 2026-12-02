CREATE TABLE `finance_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`month_key` text NOT NULL,
	`template_id` text,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`value_mode` text NOT NULL,
	`value` real NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`paycheck_slot` integer DEFAULT 1 NOT NULL,
	`sort_order` integer NOT NULL,
	`is_paid` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_entries_month_key_idx` ON `finance_entries` (`month_key`);--> statement-breakpoint
CREATE TABLE `finance_months` (
	`month_key` text PRIMARY KEY NOT NULL,
	`pay_frequency` text DEFAULT 'monthly' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `finance_periods` (
	`period_key` text PRIMARY KEY NOT NULL,
	`month_key` text NOT NULL,
	`paycheck_index` integer NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`manual_gross_override` real,
	FOREIGN KEY (`month_key`) REFERENCES `finance_months`(`month_key`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `finance_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`value_mode` text NOT NULL,
	`value` real NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`paycheck_slot` integer DEFAULT 1 NOT NULL,
	`sort_order` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL
);
