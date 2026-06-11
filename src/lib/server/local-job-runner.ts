import { runFakeLocalJobPipeline } from '@/lib/server/run-local-job-pipeline'
import { updateMediaProjectJobState } from '@/db/queries/update-media-project'
import { db } from '@/db/index'
import { mediaProjects } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { parseJobState } from '@/lib/workbench/parse-job-state'
import { isJobRecordStale } from '@/lib/server/job-staleness'

export { isJobRecordStale, STALE_JOB_THRESHOLD_MS } from '@/lib/server/job-staleness'

const runningProjects = new Set<string>()

const ACTIVE_JOB_STATUSES = new Set(['uploading', 'converting', 'transcribing', 'indexing'])

export type StartJobResult =
  | { success: true }
  | { success: false; error: string }

export async function startProjectProcessingJob(projectId: string): Promise<StartJobResult> {
  if (runningProjects.has(projectId)) {
    return { success: false, error: 'Processing is already running for this project' }
  }

  const row = db
    .select({ jobState: mediaProjects.jobState, updatedAt: mediaProjects.updatedAt })
    .from(mediaProjects)
    .where(eq(mediaProjects.id, projectId))
    .get()

  if (!row) {
    return { success: false, error: 'Project not found' }
  }

  const state = parseJobState(row.jobState)
  if (ACTIVE_JOB_STATUSES.has(state.status)) {
    if (!isJobRecordStale(row.updatedAt)) {
      return { success: false, error: 'Processing is already running for this project' }
    }
    console.log(`[local-job-runner] reclaiming stale job projectId=${projectId}`)
  }

  runningProjects.add(projectId)

  try {
    await updateMediaProjectJobState(projectId, { status: 'converting', progress: 20 })
  } catch (err) {
    runningProjects.delete(projectId)
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to start processing',
    }
  }

  runFakeLocalJobPipeline(projectId, { delayMs: 800 })
    .then(() => {
      runningProjects.delete(projectId)
    })
    .catch(() => {
      runningProjects.delete(projectId)
    })

  return { success: true }
}

export function isProjectProcessing(projectId: string): boolean {
  return runningProjects.has(projectId)
}
