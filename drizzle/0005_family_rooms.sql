CREATE TABLE `family_members` (
	`owner` text NOT NULL,
	`room` text NOT NULL,
	PRIMARY KEY(`owner`, `room`),
	FOREIGN KEY (`room`) REFERENCES `family_rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `family_room_members` ON `family_members` (`room`);--> statement-breakpoint
CREATE TABLE `family_rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`purge_at` integer NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `family_expiry` ON `family_rooms` (`purge_at`);--> statement-breakpoint
ALTER TABLE `arena_races` ADD `extra_ms` integer DEFAULT 0 NOT NULL;