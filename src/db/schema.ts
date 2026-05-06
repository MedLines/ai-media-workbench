import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { relations } from 'drizzle-orm'

export const mediaProjects = sqliteTable('media_projects', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  mediaPath: text('media_path'),
  durationMs: integer('duration_ms').notNull().default(0),
  runtimeMode: text('runtime_mode', { enum: ['demo', 'local'] }).notNull().default('local'),
  jobState: text('job_state').notNull().default('{"status":"idle"}'),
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

export const mediaProjectsRelations = relations(mediaProjects, ({ many }) => ({
  transcriptSegments: many(transcriptSegments),
}))

export const transcriptSegmentsRelations = relations(transcriptSegments, ({ one }) => ({
  project: one(mediaProjects, {
    fields: [transcriptSegments.projectId],
    references: [mediaProjects.id],
  }),
}))

export type SelectMediaProject = typeof mediaProjects.$inferSelect
export type InsertMediaProject = typeof mediaProjects.$inferInsert
export type SelectTranscriptSegment = typeof transcriptSegments.$inferSelect
export type InsertTranscriptSegment = typeof transcriptSegments.$inferInsert