import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getMediaProjectById } from '@/db/queries/get-media-project'
import { appendProjectQaExchange } from '@/db/queries/update-qa-messages'
import { buildAnalysisInput, getTaskProfile } from '@/lib/server/analysis/task-profiles'
import { streamChatCompletion } from '@/lib/server/analysis/stream-chat-completions'
import { getContextSelector } from '@/lib/server/context/get-context-selector'
import {
  answerProjectQuestion,
  buildLlamaPrompt,
  parseAnswerModelOutput,
  SYSTEM_PROMPT,
  type ParsedAnswerOutput,
} from '@/lib/server/answer-project-question'
import type { StructuredAnswer, TranscriptSegment } from '@/lib/workbench/types'

const qaProfile = getTaskProfile('qa')
const DEMO_PROJECT_ID = 'proj-demo-01'

function encodeSse(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

function isStructuredAnswerUsable(parsed: ParsedAnswerOutput, transcript: TranscriptSegment[]): boolean {
  if (!parsed.structured || parsed.structured.blocks.length === 0) return false
  if (transcript.length === 0) return true
  return parsed.structured.citations.ranges.length > 0
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params

  let question = ''
  try {
    const body = (await request.json()) as { question?: string }
    question = typeof body.question === 'string' ? body.question.trim() : ''
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  if (!question) {
    return NextResponse.json({ error: 'Question must be a non-empty string.' }, { status: 400 })
  }

  const project = await getMediaProjectById(projectId)
  if (!project) {
    return NextResponse.json({ error: 'Project not found.' }, { status: 404 })
  }

  if (project.transcript.length === 0) {
    return NextResponse.json({ error: 'Cannot answer question: project has no transcript segments.' }, { status: 400 })
  }

  const providerName = process.env.ANALYSIS_PROVIDER ?? 'mock'
  if (providerName === 'mock') {
    return NextResponse.json(
      { error: 'Streaming Q&A is not available in mock mode. Use the standard ask action.' },
      { status: 501 },
    )
  }

  const selector = getContextSelector()
  const contextResult = await selector.selectContext(project.transcript, question, {
    projectId: project.id,
  })
  const contextSegments = contextResult.segments
  const analysisInput = buildAnalysisInput(qaProfile, {
    systemPrompt: SYSTEM_PROMPT,
    userPrompt: buildLlamaPrompt(question, contextSegments),
  })

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encodeSse(event, data))
      }

      try {
        let fullText = ''
        const generator = streamChatCompletion(analysisInput)
        let result = await generator.next()

        while (!result.done) {
          fullText += result.value
          send('delta', { text: result.value })
          result = await generator.next()
        }

        const parsed = parseAnswerModelOutput(fullText, contextSegments)
        if (!isStructuredAnswerUsable(parsed, contextSegments)) {
          throw new Error(parsed.error ?? 'Failed to parse model answer output.')
        }

        const structuredAnswer = parsed.structured as StructuredAnswer

        await appendProjectQaExchange(projectId, {
          question,
          structuredAnswer,
        })

        revalidatePath(`/projects/${projectId}`)
        if (projectId === DEMO_PROJECT_ID) {
          revalidatePath('/demo')
        }

        send('done', { structuredAnswer })
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to answer question.'
        console.log(`[qa/stream] streaming failed projectId=${projectId} error=${message}. Falling back to non-streaming.`)

        const fallback = await answerProjectQuestion(projectId, question)
        if (!fallback.success) {
          send('error', { message: fallback.error })
          return
        }

        const structuredAnswer = fallback.result
        await appendProjectQaExchange(projectId, {
          question,
          structuredAnswer,
        })

        revalidatePath(`/projects/${projectId}`)
        if (projectId === DEMO_PROJECT_ID) {
          revalidatePath('/demo')
        }

        send('done', { structuredAnswer, fallback: true })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  })
}
