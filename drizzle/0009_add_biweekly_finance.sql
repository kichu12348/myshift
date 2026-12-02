CREATE TABLE `finance_paycheck_items` (
	`id` text PRIMARY KEY NOT NULL,
	`paycheck_key` text NOT NULL,
	`preset_id` text,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`value_mode` text NOT NULL,
	`value` real NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`is_paid` integer DEFAULT false NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`paycheck_key`) REFERENCES `finance_paychecks`(`paycheck_key`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `finance_paycheck_items_paycheck_key_idx` ON `finance_paycheck_items` (`paycheck_key`);--> statement-breakpoint
CREATE TABLE `finance_paychecks` (
	`paycheck_key` text PRIMARY KEY NOT NULL,
	`slot` text NOT NULL,
	`amount` real NOT NULL,
	`is_custom_amount` integer DEFAULT false NOT NULL,
	`is_initialized` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `finance_presets` (
	`id` text PRIMARY KEY NOT NULL,
	`slot` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`value_mode` text NOT NULL,
	`value` real NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`sort_order` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `finance_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`anchor_payday_date` text NOT NULL,
	`default_paycheck_amount` real NOT NULL
);
