PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_media_projects` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`media_path` text,
	`video_path` text,
	`thumbnail_path` text,
	`duration_ms` integer DEFAULT 0 NOT NULL,
	`runtime_mode` text DEFAULT 'local' NOT NULL,
	`job_state` text DEFAULT '{"status":"idle","progress":0}' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_media_projects`("id", "title", "description", "media_path", "video_path", "thumbnail_path", "duration_ms", "runtime_mode", "job_state", "created_at", "updated_at") SELECT "id", "title", "description", "media_path", "video_path", "thumbnail_path", "duration_ms", "runtime_mode", "job_state", "created_at", "updated_at" FROM `media_projects`;--> statement-breakpoint
DROP TABLE `media_projects`;--> statement-breakpoint
ALTER TABLE `__new_media_projects` RENAME TO `media_projects`;--> statement-breakpoint
PRAGMA foreign_keys=ON;