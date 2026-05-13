import { runFakeLocalJobPipeline } from '@/lib/server/run-local-job-pipeline'

const runningProjects = new Set<string>()

export type StartJobResult =
  | { success: true }
  | { success: false; error: string }

export function startProjectProcessingJob(projectId: string): StartJobResult {
  if (runningProjects.has(projectId)) {
    return { success: false, error: 'Processing is already running for this project' }
  }

  runningProjects.add(projectId)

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