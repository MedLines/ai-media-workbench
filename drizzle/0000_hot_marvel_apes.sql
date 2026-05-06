CREATE TABLE `media_projects` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`media_path` text,
	`duration_ms` integer DEFAULT 0 NOT NULL,
	`runtime_mode` text DEFAULT 'local' NOT NULL,
	`job_state` text DEFAULT '{"status":"idle"}' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `transcript_segments` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`speaker` text,
	`text` text NOT NULL,
	`start_ms` integer NOT NULL,
	`end_ms` integer NOT NULL,
	`position` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `media_projects`(`id`) ON UPDATE no action ON DELETE cascade
);
