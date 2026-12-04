CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`handle` text NOT NULL,
	`login` text NOT NULL,
	`salt` text NOT NULL,
	`verifier` text NOT NULL,
	`rounds` integer NOT NULL,
	`seat_key` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_handle_unique` ON `accounts` (`handle`);--> statement-breakpoint
CREATE TABLE `room_members` (
	`account_id` text NOT NULL,
	`code` text NOT NULL,
	`seat` text NOT NULL,
	`joined` integer NOT NULL,
	PRIMARY KEY(`account_id`, `code`),
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`code`) REFERENCES `rooms`(`code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `account_games` ON `room_members` (`account_id`,`joined`,`code`);--> statement-breakpoint
CREATE TABLE `account_sessions` (
	`digest` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sessions_expiry` ON `account_sessions` (`expires`);--> statement-breakpoint
CREATE TABLE `login_attempts` (
	`bucket` text PRIMARY KEY NOT NULL,
	`attempts` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `attempts_expiry` ON `login_attempts` (`expires`);--> statement-breakpoint
CREATE INDEX `rooms_open_lobbies` ON `rooms` (`code`) WHERE json_extract(data,'$.game.phase')='lobby' AND json_extract(data,'$.game.lobby.visibility')='open';