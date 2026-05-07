CREATE TABLE `qa_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`role` text NOT NULL,
	`content_json` text NOT NULL,
	`timestamp` integer NOT NULL,
	`position` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `media_projects`(`id`) ON UPDATE no action ON DELETE cascade
);
