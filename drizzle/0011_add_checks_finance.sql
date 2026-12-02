CREATE TABLE `finance_check_items` (
	`id` text PRIMARY KEY NOT NULL,
	`check_id` text NOT NULL,
	`template_item_id` text,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`value_mode` text NOT NULL,
	`value` real NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`is_paid` integer DEFAULT false NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`check_id`) REFERENCES `finance_checks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `finance_check_items_check_id_idx` ON `finance_check_items` (`check_id`);--> statement-breakpoint
CREATE TABLE `finance_checks` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`color` text NOT NULL,
	`template_id` text,
	`manual_amount_override` real,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_checks_start_date_idx` ON `finance_checks` (`start_date`);--> statement-breakpoint
CREATE TABLE `finance_check_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`default_duration_days` integer,
	`default_start_day` integer,
	`default_end_day` integer,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `finance_template_items` (
	`id` text PRIMARY KEY NOT NULL,
	`template_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`value_mode` text NOT NULL,
	`value` real NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`template_id`) REFERENCES `finance_check_templates`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `finance_template_items_template_id_idx` ON `finance_template_items` (`template_id`);