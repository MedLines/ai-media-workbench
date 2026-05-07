import type { JobState, JobStatus } from '@/lib/workbench/types'

const VALID_STATUSES: Set<string> = new Set([
  'idle',
  'uploading',
  'converting',
  'transcribing',
  'indexing',
  'completed',
  'error',
])

function isValidStatus(value: unknown): value is JobStatus {
  return typeof value === 'string' && VALID_STATUSES.has(value)
}

const IDLE_STATE: JobState = { status: 'idle', progress: 0 }

export function parseJobState(json: string): JobState {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return IDLE_STATE
  }

  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    isValidStatus((parsed as Record<string, unknown>).status)
  ) {
    const obj = parsed as Record<string, unknown>

    if (obj.status === 'error') {
      if (typeof obj.error === 'string' && typeof obj.progress === 'number') {
        return { status: 'error', error: obj.error, progress: obj.progress }
      }
      return IDLE_STATE
    }

    if (typeof obj.progress === 'number') {
      if (obj.status === 'idle' && obj.progress !== 0) {
        return IDLE_STATE
      }
      if (obj.status === 'completed' && obj.progress !== 100) {
        return { status: 'completed', progress: 100 }
      }
      return obj as JobState
    }

    if (obj.status === 'idle') return IDLE_STATE
    if (obj.status === 'completed') return { status: 'completed', progress: 100 }
  }

  return IDLE_STATE
}