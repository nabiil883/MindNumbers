CREATE TABLE `arena_races` (
	`id` text PRIMARY KEY NOT NULL,
	`creator` text NOT NULL,
	`opponent` text NOT NULL,
	`mode` text NOT NULL,
	`level` integer NOT NULL,
	`seconds` integer NOT NULL,
	`seed` text NOT NULL,
	`created` integer NOT NULL,
	`active` text,
	`recorded` integer DEFAULT 0 NOT NULL,
	`first_start` integer,
	`second_start` integer,
	`first` text DEFAULT '[]' NOT NULL,
	`second` text DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `arena_races_active_unique` ON `arena_races` (`active`);--> statement-breakpoint
CREATE INDEX `races_by_creator` ON `arena_races` (`creator`,`created`);--> statement-breakpoint
CREATE INDEX `races_by_opponent` ON `arena_races` (`opponent`,`created`);