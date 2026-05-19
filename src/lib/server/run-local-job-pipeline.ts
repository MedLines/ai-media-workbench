import { getMediaProjectById } from '@/db/queries/get-media-project'
import { updateMediaProjectJobState } from '@/db/queries/update-media-project'
import { updateProjectWaveformData } from '@/db/queries/update-media-project'
import { replaceProjectTranscriptSegments } from '@/db/queries/update-transcript-segments'
import { getTranscriptionProvider } from '@/lib/server/transcription/get-transcription-provider'
import { cleanTranscriptionSegments } from '@/lib/server/transcription/clean-transcription-segments'
import { generateWaveformPeaks } from '@/lib/server/generate-waveform-peaks'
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

    if (step.status === 'converting') {
      const mediaPath = project.audioUrl ?? ''
      if (mediaPath) {
        const waveform = await generateWaveformPeaks(mediaPath)
        if (waveform) {
          try {
            await updateProjectWaveformData(projectId, waveform)
          } catch (err) {
            console.error('[pipeline] Failed to persist waveform data:', err instanceof Error ? err.message : err)
          }
        }
      }
    }

    if (step.status === 'transcribing') {
      const provider = getTranscriptionProvider()
      const mediaPath = project.audioUrl ?? ''
      const transcriptionResult = await provider.transcribe({
        projectId,
        mediaPath,
      })

      if (!transcriptionResult.success) {
        const errorState: JobState = { status: 'error', error: transcriptionResult.error, progress: step.progress }
        await updateMediaProjectJobState(projectId, errorState).catch(() => {})
        return { success: false, error: transcriptionResult.error, finalState: errorState }
      }

      const { segments: cleaned } = cleanTranscriptionSegments(transcriptionResult.segments)

      try {
        await replaceProjectTranscriptSegments(projectId, cleaned)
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