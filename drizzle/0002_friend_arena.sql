CREATE TABLE `arena_duels` (
	`id` text PRIMARY KEY NOT NULL,
	`creator` text NOT NULL,
	`opponent` text NOT NULL,
	`seed` text NOT NULL,
	`level` integer NOT NULL,
	`created` integer NOT NULL,
	`first` text DEFAULT '[]' NOT NULL,
	`second` text DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `duels_by_creator` ON `arena_duels` (`creator`,`created`);--> statement-breakpoint
CREATE INDEX `duels_by_opponent` ON `arena_duels` (`opponent`,`created`);--> statement-breakpoint
CREATE TABLE `arena_friends` (
	`low` text NOT NULL,
	`high` text NOT NULL,
	`sender` text NOT NULL,
	`status` text NOT NULL,
	PRIMARY KEY(`low`, `high`)
);
--> statement-breakpoint
CREATE INDEX `friends_by_high` ON `arena_friends` (`high`);--> statement-breakpoint
CREATE TABLE `arena_players` (
	`owner` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `arena_players_code_unique` ON `arena_players` (`code`);