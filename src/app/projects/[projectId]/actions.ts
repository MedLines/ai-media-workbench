'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { runFakeLocalJobPipeline } from '@/lib/server/run-local-job-pipeline'
import { deleteLocalMediaProject } from '@/lib/server/delete-local-media-project'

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

export async function deleteProjectAction(projectId: string): Promise<void> {
  const result = await deleteLocalMediaProject(projectId)

  if (!result.success) {
    throw new Error(result.error)
  }

  revalidatePath('/projects')
  redirect('/projects')
}