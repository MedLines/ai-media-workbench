import { runFakeLocalJobPipeline } from '@/lib/server/run-local-job-pipeline'
import { updateMediaProjectJobState } from '@/db/queries/update-media-project'

const runningProjects = new Set<string>()

export type StartJobResult =
  | { success: true }
  | { success: false; error: string }

export async function startProjectProcessingJob(projectId: string): Promise<StartJobResult> {
  if (runningProjects.has(projectId)) {
    return { success: false, error: 'Processing is already running for this project' }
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
