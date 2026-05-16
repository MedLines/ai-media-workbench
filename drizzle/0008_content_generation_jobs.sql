CREATE TABLE `content_generation_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`task_type` text NOT NULL,
	`status` text DEFAULT 'idle' NOT NULL,
	`error` text,
	`started_at` integer,
	`finished_at` integer,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `media_projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `content_generation_jobs_project_task_unique` ON `content_generation_jobs` (`project_id`,`task_type`);
