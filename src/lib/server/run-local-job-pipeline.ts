import { getMediaProjectById } from '@/db/queries/get-media-project'
import { updateMediaProjectJobState } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import type { JobState } from '@/lib/workbench/types'

export interface RunFakeLocalJobPipelineOptions {
  delayMs?: number
}

const STEPS: JobState[] = [
  { status: 'converting', progress: 20 },
  { status: 'transcribing', progress: 55 },
  { status: 'indexing', progress: 85 },
  { status: 'completed', progress: 100 },
]

const MOCK_TRANSCRIPT = [
  { id: 'seg-mock-01', text: 'Welcome to this episode of the show.', startMs: 0, endMs: 3500 },
  { id: 'seg-mock-02', text: 'Today we are exploring the boundaries of machine creativity.', startMs: 3500, endMs: 8200, speaker: 'Host' },
  { id: 'seg-mock-03', text: 'Can a machine truly be creative, or is it just recombining patterns?', startMs: 8200, endMs: 14500, speaker: 'Host' },
]

export async function runFakeLocalJobPipeline(
  projectId: string,
  options?: RunFakeLocalJobPipelineOptions,
): Promise<{ success: true; finalState: JobState } | { success: false; error: string; finalState: JobState }> {
  const project = await getMediaProjectById(projectId)
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }

  const delayMs = options?.delayMs ?? 0

  for (const step of STEPS) {
    if (delayMs > 0) {
      await sleep(delayMs)
    }

    try {
      await updateMediaProjectJobState(projectId, step)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      const errorState: JobState = { status: 'error', error: errorMessage, progress: step.progress }
      await updateMediaProjectJobState(projectId, errorState).catch(() => {})
      return { success: false, error: errorMessage, finalState: errorState }
    }

    if (step.status === 'transcribing') {
      try {
        await replaceProjectTranscriptSegments(projectId, MOCK_TRANSCRIPT)
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err)
        const errorState: JobState = { status: 'error', error: errorMessage, progress: step.progress }
        await updateMediaProjectJobState(projectId, errorState).catch(() => {})
        return { success: false, error: errorMessage, finalState: errorState }
      }
    }
  }

  return { success: true, finalState: STEPS[STEPS.length - 1] }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}