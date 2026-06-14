'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { startProjectProcessingJob } from '@/lib/server/local-job-runner'
import { startContentJob } from '@/lib/server/content-job-runner'
import { deleteLocalMediaProject } from '@/lib/server/delete-local-media-project'
import { answerProjectQuestion } from '@/lib/server/answer-project-question'
import { appendProjectQaExchange } from '@/db/queries/update-qa-messages'
import { clearProjectQaHistory } from '@/db/queries/clear-qa-messages'
import { updateTranscriptSegment } from '@/db/queries/update-transcript-segment'
import { updateExtractedItemReviewStatus } from '@/db/queries/update-extracted-item'
import type { ReviewStatus } from '@/lib/workbench/types'

const VALID_REVIEW_STATUSES = new Set<string>(['pending', 'useful', 'hidden'])
const DEMO_PROJECT_ID = 'proj-demo-01'

export interface StartProcessingSuccess {
  success: true
}

export interface StartProcessingError {
  success: false
  error: string
}

export type StartProcessingResult = StartProcessingSuccess | StartProcessingError

export async function startFakeProcessing(projectId: string): Promise<StartProcessingResult> {
  const result = await startProjectProcessingJob(projectId)

  revalidatePath(`/projects/${projectId}`)

  return result
}

export async function deleteProjectAction(projectId: string): Promise<void> {
  const result = await deleteLocalMediaProject(projectId)

  if (!result.success) {
    throw new Error(result.error)
  }

  revalidatePath('/projects')
  redirect('/projects')
}

export type GenerateItemsResult =
  | { success: true; status: 'started' | 'already_running' }
  | { success: false; error: string }

export async function generateExtractedItemsAction(projectId: string): Promise<GenerateItemsResult> {
  console.log(`[projects/actions] generateExtractedItemsAction called projectId=${projectId}`)
  const result = startContentJob(projectId, 'extracted-items')

  revalidatePath(`/projects/${projectId}`)

  return result
}

export type GenerateChaptersResult =
  | { success: true; status: 'started' | 'already_running' }
  | { success: false; error: string }

export async function generateChaptersAction(projectId: string): Promise<GenerateChaptersResult> {
  console.log(`[projects/actions] generateChaptersAction called projectId=${projectId}`)
  const result = startContentJob(projectId, 'chapters')

  revalidatePath(`/projects/${projectId}`)

  return result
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
      structuredAnswer: result.result,
    })

    revalidatePath(`/projects/${projectId}`)

    if (projectId === DEMO_PROJECT_ID) {
      revalidatePath('/demo')
    }

    const flatText = result.result.blocks
      .map((block) => {
        if (block.kind === 'list') return block.items.join('; ')
        return block.text
      })
      .join('\n\n')

    return {
      success: true,
      answer: flatText,
      citations: result.result.citations.ranges,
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

export type SetExtractedItemReviewStatusResult =
  | { success: true }
  | { success: false; error: string }

export async function setExtractedItemReviewStatusAction(
  projectId: string,
  itemId: string,
  reviewStatus: ReviewStatus,
): Promise<SetExtractedItemReviewStatusResult> {
  if (!VALID_REVIEW_STATUSES.has(reviewStatus)) {
    return { success: false, error: `Invalid review status: ${reviewStatus}` }
  }

  try {
    await updateExtractedItemReviewStatus(itemId, reviewStatus)
    revalidatePath(`/projects/${projectId}`)
    return { success: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update review status.'
    return { success: false, error: message }
  }
}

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
