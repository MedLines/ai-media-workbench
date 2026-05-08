'use server'

import { revalidatePath } from 'next/cache'
import { runFakeLocalJobPipeline } from '@/lib/server/run-local-job-pipeline'

export interface StartProcessingSuccess {
  success: true
}

export interface StartProcessingError {
  success: false
  error: string
}

export type StartProcessingResult = StartProcessingSuccess | StartProcessingError

export async function startFakeProcessing(projectId: string): Promise<StartProcessingResult> {
  try {
    const result = await runFakeLocalJobPipeline(projectId, { delayMs: 800 })

    revalidatePath(`/projects/${projectId}`)

    if (result.success) {
      return { success: true }
    }

    return { success: false, error: result.error }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Processing failed.'
    return { success: false, error: message }
  }
}