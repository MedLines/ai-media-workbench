'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { runFakeLocalJobPipeline } from '@/lib/server/run-local-job-pipeline'
import { deleteLocalMediaProject } from '@/lib/server/delete-local-media-project'
import { generateExtractedItems } from '@/lib/server/generate-extracted-items'
import { generateChapters } from '@/lib/server/generate-chapters'
import { answerProjectQuestion } from '@/lib/server/answer-project-question'
import { appendProjectQaExchange } from '@/db/queries/update-qa-messages'
import { clearProjectQaHistory } from '@/db/queries/clear-qa-messages'
import { updateTranscriptSegment } from '@/db/queries/update-transcript-segment'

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

export interface GenerateItemsSuccess {
  success: true
  count: number
}

export interface GenerateItemsError {
  success: false
  error: string
}

export type GenerateItemsResult = GenerateItemsSuccess | GenerateItemsError

export async function generateExtractedItemsAction(projectId: string): Promise<GenerateItemsResult> {
  try {
    const result = await generateExtractedItems(projectId)

    revalidatePath(`/projects/${projectId}`)

    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate extracted items.'
    return { success: false, error: message }
  }
}

export interface GenerateChaptersSuccess {
  success: true
  count: number
}

export interface GenerateChaptersError {
  success: false
  error: string
}

export type GenerateChaptersResult = GenerateChaptersSuccess | GenerateChaptersError

export async function generateChaptersAction(projectId: string): Promise<GenerateChaptersResult> {
  try {
    const result = await generateChapters(projectId)

    revalidatePath(`/projects/${projectId}`)

    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate chapters.'
    return { success: false, error: message }
  }
}

export interface AskProjectQuestionSuccess {
  success: true
  answer: string
  citations: Array<{ segmentId: string; startMs: number; endMs: number; text?: string }>
}

export interface AskProjectQuestionError {
  success: false
  error: string
}

export type AskProjectQuestionResult = AskProjectQuestionSuccess | AskProjectQuestionError

export async function askProjectQuestionAction(
  projectId: string,
  question: string,
): Promise<AskProjectQuestionResult> {
  try {
    const result = await answerProjectQuestion(projectId, question)

    if (!result.success) {
      return { success: false, error: result.error }
    }

    await appendProjectQaExchange(projectId, {
      question,
      answer: result.result.answer,
      citations: result.result.citations,
    })

    revalidatePath(`/projects/${projectId}`)

    return {
      success: true,
      answer: result.result.answer,
      citations: result.result.citations,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to answer question.'
    return { success: false, error: message }
  }
}

export interface ClearQaHistorySuccess {
  success: true
  deletedCount: number
}

export interface ClearQaHistoryError {
  success: false
  error: string
}

export type ClearQaHistoryResult = ClearQaHistorySuccess | ClearQaHistoryError

export async function clearQaHistoryAction(projectId: string): Promise<ClearQaHistoryResult> {
  try {
    const result = await clearProjectQaHistory(projectId)

    revalidatePath(`/projects/${projectId}`)

    return { success: true, deletedCount: result.deletedCount }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to clear Q&A history.'
    return { success: false, error: message }
  }
}

export interface UpdateSegmentSuccess {
  success: true
  segmentId: string
}

export interface UpdateSegmentError {
  success: false
  error: string
}

export type UpdateSegmentResult = UpdateSegmentSuccess | UpdateSegmentError

export async function updateTranscriptSegmentAction(
  segmentId: string,
  projectId: string,
  text: string,
  speaker?: string | null,
): Promise<UpdateSegmentResult> {
  try {
    const result = await updateTranscriptSegment(segmentId, projectId, { text, speaker })

    revalidatePath(`/projects/${projectId}`)

    return { success: true, segmentId: result.segmentId }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update transcript segment.'
    return { success: false, error: message }
  }
}