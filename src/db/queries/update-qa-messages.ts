import { db, sqlite } from '@/db/index'
import { qaMessages } from '@/db/schema'
import { eq, sql } from 'drizzle-orm'
import crypto from 'node:crypto'
import type { SourceRange, StructuredAnswer } from '@/lib/workbench/types'

export interface AppendQaExchangeInput {
  question: string
  answer?: string
  citations?: SourceRange[]
  structuredAnswer?: StructuredAnswer
}

export interface AppendQaExchangeResult {
  success: true
  userMessageId: string
  assistantMessageId: string
}

export async function appendProjectQaExchange(
  projectId: string,
  input: AppendQaExchangeInput,
): Promise<AppendQaExchangeResult> {
  if (!input.question || typeof input.question !== 'string' || !input.question.trim()) {
    throw new Error('Question must be a non-empty string')
  }
  const hasStructured = input.structuredAnswer?.kind === 'blocks' && input.structuredAnswer.blocks.length > 0
  const hasLegacyAnswer = typeof input.answer === 'string' && input.answer.trim().length > 0

  if (!hasStructured && !hasLegacyAnswer) {
    throw new Error('Answer must be a non-empty string or structured blocks payload')
  }

  const citations = input.citations ?? []
  if (!hasStructured && !Array.isArray(input.citations)) {
    throw new Error('Citations must be an array')
  }
  for (let i = 0; i < citations.length; i++) {
    const c = citations[i]
    if (!c.segmentId || typeof c.segmentId !== 'string') {
      throw new Error(`Citation at index ${i}: segmentId must be a non-empty string`)
    }
    if (typeof c.startMs !== 'number') {
      throw new Error(`Citation at index ${i}: startMs must be a number`)
    }
    if (typeof c.endMs !== 'number') {
      throw new Error(`Citation at index ${i}: endMs must be a number`)
    }
  }

  const now = Date.now()
  const userMessageId = `qa-${crypto.randomUUID()}`
  const assistantMessageId = `qa-${crypto.randomUUID()}`

  const maxPositionRow = db
    .select({ maxPosition: sql<number>`coalesce(max(${qaMessages.position}), -1)` })
    .from(qaMessages)
    .where(eq(qaMessages.projectId, projectId))
    .get()

  const nextPosition = (maxPositionRow?.maxPosition ?? -1) + 1

  const userContentJson = JSON.stringify(input.question.trim())
  const assistantContentJson = hasStructured
    ? JSON.stringify(input.structuredAnswer)
    : JSON.stringify({
        text: input.answer!.trim(),
        citations: {
          ranges: citations,
        },
      })

  const insertPair = sqlite.transaction(() => {
    db.insert(qaMessages).values({
      id: userMessageId,
      projectId,
      role: 'user',
      contentJson: userContentJson,
      timestamp: now,
      position: nextPosition,
    }).run()

    db.insert(qaMessages).values({
      id: assistantMessageId,
      projectId,
      role: 'assistant',
      contentJson: assistantContentJson,
      timestamp: now + 1,
      position: nextPosition + 1,
    }).run()
  })

  insertPair()

  return { success: true, userMessageId, assistantMessageId }
}