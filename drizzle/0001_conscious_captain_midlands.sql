CREATE TABLE `stage_changes` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`level` integer NOT NULL,
	`at` integer NOT NULL,
	`reason` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE INDEX `stages_by_owner_date` ON `stage_changes` (`owner`,`at`);