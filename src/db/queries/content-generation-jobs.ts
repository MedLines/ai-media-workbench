import crypto from 'node:crypto'
import { db, sqlite } from '@/db/index'
import { contentGenerationJobs } from '@/db/schema'
import { eq } from 'drizzle-orm'

export type ContentTaskType = 'extracted-items' | 'chapters'
export type ContentGenerationJobStatus = 'idle' | 'running' | 'succeeded' | 'failed'

export interface ContentGenerationStatusEntry {
  taskType: ContentTaskType
  status: ContentGenerationJobStatus
  error: string | null
  startedAt: string | null
  finishedAt: string | null
  updatedAt: string | null
}

export interface ContentGenerationStatus {
  extractedItems: ContentGenerationStatusEntry
  chapters: ContentGenerationStatusEntry
}

let ensuredSchema = false

function ensureContentGenerationJobsSchema(): void {
  if (ensuredSchema) return

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS content_generation_jobs (
      id text PRIMARY KEY NOT NULL,
      project_id text NOT NULL,
      task_type text NOT NULL,
      status text NOT NULL DEFAULT 'idle',
      error text,
      started_at integer,
      finished_at integer,
      updated_at integer NOT NULL,
      FOREIGN KEY (project_id) REFERENCES media_projects(id) ON DELETE CASCADE
    );
  `)
  sqlite.exec('CREATE UNIQUE INDEX IF NOT EXISTS content_generation_jobs_project_task_unique ON content_generation_jobs(project_id, task_type);')

  ensuredSchema = true
}

function toIso(value: Date | string | number | null): string | null {
  if (value == null) return null
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'number') {
    const ms = value < 10_000_000_000 ? value * 1000 : value
    return new Date(ms).toISOString()
  }
  const numeric = Number(value)
  if (!Number.isNaN(numeric)) {
    const ms = numeric < 10_000_000_000 ? numeric * 1000 : numeric
    return new Date(ms).toISOString()
  }
  return new Date(value).toISOString()
}

function defaultEntry(taskType: ContentTaskType): ContentGenerationStatusEntry {
  return {
    taskType,
    status: 'idle',
    error: null,
    startedAt: null,
    finishedAt: null,
    updatedAt: null,
  }
}

function nowEpochSeconds(): number {
  return Math.floor(Date.now() / 1000)
}

function epochToDate(value: number): Date {
  const ms = value < 10_000_000_000 ? value * 1000 : value
  return new Date(ms)
}

export function getContentGenerationJobRecord(
  projectId: string,
  taskType: ContentTaskType,
): { status: ContentGenerationJobStatus; updatedAt: Date } | null {
  ensureContentGenerationJobsSchema()
  const row = sqlite
    .prepare('SELECT status, updated_at FROM content_generation_jobs WHERE project_id = ? AND task_type = ?')
    .get(projectId, taskType) as { status: string; updated_at: number } | undefined

  if (!row) return null

  return {
    status: row.status as ContentGenerationJobStatus,
    updatedAt: epochToDate(row.updated_at),
  }
}

export function startContentGenerationJob(projectId: string, taskType: ContentTaskType): void {
  ensureContentGenerationJobsSchema()
  const now = nowEpochSeconds()
  sqlite.prepare(`
    INSERT INTO content_generation_jobs (
      id, project_id, task_type, status, error, started_at, finished_at, updated_at
    ) VALUES (?, ?, ?, 'running', NULL, ?, NULL, ?)
    ON CONFLICT(project_id, task_type) DO UPDATE SET
      status = 'running',
      error = NULL,
      started_at = excluded.started_at,
      finished_at = NULL,
      updated_at = excluded.updated_at
  `).run(`cgjob-${crypto.randomUUID()}`, projectId, taskType, now, now)
}

export function completeContentGenerationJob(projectId: string, taskType: ContentTaskType): void {
  ensureContentGenerationJobsSchema()
  const now = nowEpochSeconds()
  sqlite.prepare(`
    INSERT INTO content_generation_jobs (
      id, project_id, task_type, status, error, started_at, finished_at, updated_at
    ) VALUES (?, ?, ?, 'succeeded', NULL, ?, ?, ?)
    ON CONFLICT(project_id, task_type) DO UPDATE SET
      status = 'succeeded',
      error = NULL,
      started_at = COALESCE(content_generation_jobs.started_at, excluded.started_at),
      finished_at = excluded.finished_at,
      updated_at = excluded.updated_at
  `).run(`cgjob-${crypto.randomUUID()}`, projectId, taskType, now, now, now)
}

export function failContentGenerationJob(projectId: string, taskType: ContentTaskType, error: string): void {
  ensureContentGenerationJobsSchema()
  const now = nowEpochSeconds()
  sqlite.prepare(`
    INSERT INTO content_generation_jobs (
      id, project_id, task_type, status, error, started_at, finished_at, updated_at
    ) VALUES (?, ?, ?, 'failed', ?, ?, ?, ?)
    ON CONFLICT(project_id, task_type) DO UPDATE SET
      status = 'failed',
      error = excluded.error,
      started_at = COALESCE(content_generation_jobs.started_at, excluded.started_at),
      finished_at = excluded.finished_at,
      updated_at = excluded.updated_at
  `).run(`cgjob-${crypto.randomUUID()}`, projectId, taskType, error, now, now, now)
}

export async function getContentGenerationStatus(projectId: string): Promise<ContentGenerationStatus> {
  ensureContentGenerationJobsSchema()

  const rows = await db
    .select()
    .from(contentGenerationJobs)
    .where(eq(contentGenerationJobs.projectId, projectId))

  const extractedItems = defaultEntry('extracted-items')
  const chapters = defaultEntry('chapters')

  for (const row of rows) {
    const taskType = row.taskType as ContentTaskType
    const entry: ContentGenerationStatusEntry = {
      taskType,
      status: row.status as ContentGenerationJobStatus,
      error: row.error,
      startedAt: toIso(row.startedAt),
      finishedAt: toIso(row.finishedAt),
      updatedAt: toIso(row.updatedAt),
    }

    if (taskType === 'extracted-items') {
      Object.assign(extractedItems, entry)
    } else if (taskType === 'chapters') {
      Object.assign(chapters, entry)
    }
  }

  return { extractedItems, chapters }
}
