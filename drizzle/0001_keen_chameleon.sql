CREATE TABLE `extracted_items` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`content` text NOT NULL,
	`timestamp` integer NOT NULL,
	`citations_json` text NOT NULL,
	`position` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `media_projects`(`id`) ON UPDATE no action ON DELETE cascade
);
