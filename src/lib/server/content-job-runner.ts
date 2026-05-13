import { generateExtractedItems } from '@/lib/server/generate-extracted-items'
import { generateChapters } from '@/lib/server/generate-chapters'

export type ContentTaskType = 'extracted-items' | 'chapters'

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
  const key = taskKey(projectId, taskType)

  if (runningTasks.has(key)) {
    return { success: true, status: 'already_running' }
  }

  runningTasks.set(key, { projectId, taskType })

  const run = taskType === 'extracted-items' ? generateExtractedItems : generateChapters

  run(projectId)
    .then(() => {
      runningTasks.delete(key)
    })
    .catch(() => {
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