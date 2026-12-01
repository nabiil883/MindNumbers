CREATE TABLE `practice_sessions` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`finished` integer NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE INDEX `sessions_by_date` ON `practice_sessions` (`owner`,`finished`);