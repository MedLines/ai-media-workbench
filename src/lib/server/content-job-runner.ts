import { generateExtractedItems } from '@/lib/server/generate-extracted-items'
import { generateChapters } from '@/lib/server/generate-chapters'
import {
  startContentGenerationJob,
  completeContentGenerationJob,
  failContentGenerationJob,
  getContentGenerationJobRecord,
  type ContentTaskType,
} from '@/db/queries/content-generation-jobs'
import { isJobRecordStale } from '@/lib/server/job-staleness'

interface RunningTask {
  projectId: string
  taskType: ContentTaskType
}

const runningTasks = new Map<string, RunningTask>()

function taskKey(projectId: string, taskType: ContentTaskType): string {
  return `${projectId}:${taskType}`
}

export type StartContentJobResult =
  | { success: true; status: 'started' | 'already_running' }
  | { success: false; error: string }

export function startContentJob(
  projectId: string,
  taskType: ContentTaskType,
): StartContentJobResult {
  console.log(`[content-job-runner] start requested projectId=${projectId} taskType=${taskType}`)
  const key = taskKey(projectId, taskType)

  if (runningTasks.has(key)) {
    console.log(`[content-job-runner] already running projectId=${projectId} taskType=${taskType}`)
    return { success: true, status: 'already_running' }
  }

  const record = getContentGenerationJobRecord(projectId, taskType)
  if (record?.status === 'running') {
    if (!isJobRecordStale(record.updatedAt)) {
      console.log(`[content-job-runner] already running (persisted) projectId=${projectId} taskType=${taskType}`)
      return { success: true, status: 'already_running' }
    }
    console.log(`[content-job-runner] reclaiming stale job projectId=${projectId} taskType=${taskType}`)
  }

  runningTasks.set(key, { projectId, taskType })

  try {
    startContentGenerationJob(projectId, taskType)
    console.log(`[content-job-runner] status=running persisted projectId=${projectId} taskType=${taskType}`)
  } catch (err) {
    runningTasks.delete(key)
    const message = err instanceof Error ? err.message : String(err)
    return { success: false, error: `Failed to set content job status to running: ${message}` }
  }

  const run = taskType === 'extracted-items' ? generateExtractedItems : generateChapters
  console.log(`[content-job-runner] generation started projectId=${projectId} taskType=${taskType}`)

  run(projectId)
    .then((result) => {
      if (result.success) {
        console.log(`[content-job-runner] generation succeeded projectId=${projectId} taskType=${taskType} count=${result.count}`)
        try {
          completeContentGenerationJob(projectId, taskType)
          console.log(`[content-job-runner] status=succeeded persisted projectId=${projectId} taskType=${taskType}`)
        } catch (err) {
          console.error(
            `[content-job-runner] failed to persist succeeded status projectId=${projectId} taskType=${taskType} error=${err instanceof Error ? err.message : String(err)}`,
          )
        }
      } else {
        console.error(`[content-job-runner] generation failed projectId=${projectId} taskType=${taskType} error=${result.error}`)
        try {
          failContentGenerationJob(projectId, taskType, result.error)
          console.log(`[content-job-runner] status=failed persisted projectId=${projectId} taskType=${taskType}`)
        } catch (err) {
          console.error(
            `[content-job-runner] failed to persist failed status projectId=${projectId} taskType=${taskType} error=${err instanceof Error ? err.message : String(err)}`,
          )
        }
      }
      runningTasks.delete(key)
    })
    .catch((err) => {
      const message = err instanceof Error ? err.message : String(err)
      console.error(`[content-job-runner] generation threw projectId=${projectId} taskType=${taskType} error=${message}`)
      try {
        failContentGenerationJob(projectId, taskType, message)
        console.log(`[content-job-runner] status=failed persisted projectId=${projectId} taskType=${taskType}`)
      } catch (persistErr) {
        console.error(
          `[content-job-runner] failed to persist thrown failed status projectId=${projectId} taskType=${taskType} error=${persistErr instanceof Error ? persistErr.message : String(persistErr)}`,
        )
      }
      runningTasks.delete(key)
    })

  return { success: true, status: 'started' }
}

export function isContentJobRunning(projectId: string, taskType: ContentTaskType): boolean {
  return runningTasks.has(taskKey(projectId, taskType))
}

export function getRunningContentJobs(projectId: string): ContentTaskType[] {
  const tasks: ContentTaskType[] = []
  for (const task of runningTasks.values()) {
    if (task.projectId === projectId) {
      tasks.push(task.taskType)
    }
  }
  return tasks
}
