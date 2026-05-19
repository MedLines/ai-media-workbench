import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { relations } from 'drizzle-orm'

export const mediaProjects = sqliteTable('media_projects', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  mediaPath: text('media_path'),
  videoPath: text('video_path'),
  thumbnailPath: text('thumbnail_path'),
  durationMs: integer('duration_ms').notNull().default(0),
  runtimeMode: text('runtime_mode', { enum: ['demo', 'local'] }).notNull().default('local'),
  waveformPeaksJson: text('waveform_peaks_json'),
  waveformDurationMs: integer('waveform_duration_ms'),
  jobState: text('job_state').notNull().default('{"status":"idle","progress":0}'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const transcriptSegments = sqliteTable('transcript_segments', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => mediaProjects.id, { onDelete: 'cascade' }),
  speaker: text('speaker'),
  text: text('text').notNull(),
  startMs: integer('start_ms').notNull(),
  endMs: integer('end_ms').notNull(),
  position: integer('position').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const chapters = sqliteTable('chapters', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => mediaProjects.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  startMs: integer('start_ms').notNull(),
  endMs: integer('end_ms').notNull(),
  position: integer('position').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const qaMessages = sqliteTable('qa_messages', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => mediaProjects.id, { onDelete: 'cascade' }),
  role: text('role', { enum: ['user', 'assistant'] }).notNull(),
  contentJson: text('content_json').notNull(),
  timestamp: integer('timestamp').notNull(),
  position: integer('position').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const extractedItems = sqliteTable('extracted_items', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => mediaProjects.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['quote', 'insight', 'key_moment'] }).notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  timestamp: integer('timestamp').notNull(),
  citationsJson: text('citations_json').notNull(),
  reviewStatus: text('review_status', { enum: ['pending', 'useful', 'hidden'] }).notNull().default('pending'),
  position: integer('position').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const contentGenerationJobs = sqliteTable('content_generation_jobs', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => mediaProjects.id, { onDelete: 'cascade' }),
  taskType: text('task_type', { enum: ['extracted-items', 'chapters'] }).notNull(),
  status: text('status', { enum: ['idle', 'running', 'succeeded', 'failed'] }).notNull().default('idle'),
  error: text('error'),
  startedAt: integer('started_at', { mode: 'timestamp' }),
  finishedAt: integer('finished_at', { mode: 'timestamp' }),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
}, (table) => ({
  projectTaskUnique: uniqueIndex('content_generation_jobs_project_task_unique').on(table.projectId, table.taskType),
}))

export const mediaProjectsRelations = relations(mediaProjects, ({ many }) => ({
  transcriptSegments: many(transcriptSegments),
  extractedItems: many(extractedItems),
  qaMessages: many(qaMessages),
  chapters: many(chapters),
  contentGenerationJobs: many(contentGenerationJobs),
}))

export const transcriptSegmentsRelations = relations(transcriptSegments, ({ one }) => ({
  project: one(mediaProjects, {
    fields: [transcriptSegments.projectId],
    references: [mediaProjects.id],
  }),
}))

export const extractedItemsRelations = relations(extractedItems, ({ one }) => ({
  project: one(mediaProjects, {
    fields: [extractedItems.projectId],
    references: [mediaProjects.id],
  }),
}))

export const qaMessagesRelations = relations(qaMessages, ({ one }) => ({
  project: one(mediaProjects, {
    fields: [qaMessages.projectId],
    references: [mediaProjects.id],
  }),
}))

export const chaptersRelations = relations(chapters, ({ one }) => ({
  project: one(mediaProjects, {
    fields: [chapters.projectId],
    references: [mediaProjects.id],
  }),
}))

export const contentGenerationJobsRelations = relations(contentGenerationJobs, ({ one }) => ({
  project: one(mediaProjects, {
    fields: [contentGenerationJobs.projectId],
    references: [mediaProjects.id],
  }),
}))

export type SelectMediaProject = typeof mediaProjects.$inferSelect
export type InsertMediaProject = typeof mediaProjects.$inferInsert
export type SelectTranscriptSegment = typeof transcriptSegments.$inferSelect
export type InsertTranscriptSegment = typeof transcriptSegments.$inferInsert
export type SelectExtractedItem = typeof extractedItems.$inferSelect
export type InsertExtractedItem = typeof extractedItems.$inferInsert
export type SelectQaMessage = typeof qaMessages.$inferSelect
export type InsertQaMessage = typeof qaMessages.$inferInsert
export type SelectChapter = typeof chapters.$inferSelect
export type InsertChapter = typeof chapters.$inferInsert
export type SelectContentGenerationJob = typeof contentGenerationJobs.$inferSelect
export type InsertContentGenerationJob = typeof contentGenerationJobs.$inferInsert
