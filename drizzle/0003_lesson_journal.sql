CREATE TABLE `lesson_journal` (
	`owner` text NOT NULL,
	`lesson` text NOT NULL,
	`pick` integer,
	`note` text DEFAULT '' NOT NULL,
	PRIMARY KEY(`owner`, `lesson`)
);
