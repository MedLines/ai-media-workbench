'use client'

import { cn } from '@/lib/utils'
import { useState, useTransition, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { AssistantQaMessage, QaMessage, StructuredAnswer, UserQaMessage } from '@/lib/workbench/types'
import { getAssistantQaCitations } from '@/lib/workbench/flatten-assistant-content'
import { askProjectQuestionAction } from './actions'
import { AnswerBlocksRenderer } from './answer-blocks'
import { ArrowUp } from 'lucide-react'
import type { ButtonDials } from './button-dials'
import type { FadeShadowStyles } from './fade-shadow-dials'
import { consumeProjectQaStream } from '@/lib/client/qa-stream'
import { streamScriptedAnswer } from '@/lib/client/scripted-qa-stream'
import { parseStreamingAnswerSnapshot, type StreamingAnswerSnapshot } from '@/lib/client/parse-streaming-answer'
import { StreamingAnswerView } from './streaming-answer-view'
import { useStickToBottom } from './use-stick-to-bottom'

const EMPTY_SNAPSHOT: StreamingAnswerSnapshot = { blocks: [], hasStarted: false }

/**
 * Answers questions in the browser, for the hosted demo where there is no model or database.
 * Answers are not saved, so they last until the page reloads.
 */
export interface LocalQaSource {
  answer: (question: string) => StructuredAnswer
  /** Offered as one-tap questions; each disappears once asked. */
  suggestedQuestions: string[]
  /** One line under the input saying where answers come from. */
  note: string
}

const VISIBLE_SUGGESTIONS = 2

/** Read in event handlers only; kept outside the component so render stays pure. */
function currentTimestamp() {
  return Date.now()
}

const EMPTY_STRUCTURED_ANSWER: StructuredAnswer = {
  kind: 'blocks',
  blocks: [],
  citations: { ranges: [] },
}

interface AskQuestionPanelProps {
  projectId: string
  qaMessages: QaMessage[]
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  showHeader?: boolean
  className?: string
  fadeShadowStyles: FadeShadowStyles
  citationDials: ButtonDials['citation']
  readOnly?: boolean
  canAskQuestions?: boolean
  localQa?: LocalQaSource
}

export function AskQuestionPanel({
  projectId,
  qaMessages,
  onCitationClick,
  showHeader = true,
  className,
  fadeShadowStyles,
  citationDials,
  readOnly = false,
  canAskQuestions = !readOnly,
  localQa,
}: AskQuestionPanelProps) {
  const router = useRouter()
  const [question, setQuestion] = useState('')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [localQaMessages, setLocalQaMessages] = useState(qaMessages)
  const [streamingAssistantId, setStreamingAssistantId] = useState<string | null>(null)
  const [streamingSnapshot, setStreamingSnapshot] = useState<StreamingAnswerSnapshot>(EMPTY_SNAPSHOT)
  const [streamingFinalAnswer, setStreamingFinalAnswer] = useState<StructuredAnswer | null>(null)
  const [entrancingMessageId, setEntrancingMessageId] = useState<string | null>(null)
  const streamingAssistantIdRef = useRef<string | null>(null)
  const qaMessageCountRef = useRef(qaMessages.length)
  const streamReconcilePendingRef = useRef(false)
  const streamAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (streamingAssistantIdRef.current) return

    if (streamReconcilePendingRef.current) {
      // A stream just persisted its exchange; adopt the server messages
      // WITHOUT replaying an entrance animation on an already-visible message.
      // Wait until the server props actually include the new exchange so we
      // never replace a freshly-streamed answer with stale props.
      if (qaMessages.length > qaMessageCountRef.current) {
        streamReconcilePendingRef.current = false
        qaMessageCountRef.current = qaMessages.length
        setLocalQaMessages(qaMessages)
      }
      return
    }

    if (qaMessages.length > qaMessageCountRef.current) {
      const newMessages = qaMessages.slice(qaMessageCountRef.current)
      const newAssistant = [...newMessages].reverse().find((message) => message.role === 'assistant')
      if (newAssistant) {
        setEntrancingMessageId(newAssistant.id)
      }
    }
    qaMessageCountRef.current = qaMessages.length
    setLocalQaMessages(qaMessages)
  }, [qaMessages])

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort()
    }
  }, [])

  const isStreaming = streamingAssistantId !== null
  const askedQuestions = new Set(
    localQaMessages.flatMap((message) => (message.role === 'user' ? [message.content.trim().toLowerCase()] : [])),
  )
  const suggestions = (localQa?.suggestedQuestions ?? [])
    .filter((suggestion) => !askedQuestions.has(suggestion.toLowerCase()))
    .slice(0, VISIBLE_SUGGESTIONS)
  const { containerRef, bottomRef } = useStickToBottom(
    [localQaMessages.length, streamingSnapshot, streamingFinalAnswer],
    isStreaming,
  )

  function resetStreamingState() {
    setStreamingSnapshot(EMPTY_SNAPSHOT)
    setStreamingFinalAnswer(null)
    setStreamingAssistantId(null)
    streamingAssistantIdRef.current = null
  }

  function finishStreaming() {
    resetStreamingState()
    // Local answers never reach the server, so there is nothing to reconcile.
    if (localQa) return
    streamReconcilePendingRef.current = true
    startTransition(() => {
      router.refresh()
    })
  }

  function clearAssistantEntrance() {
    setEntrancingMessageId(null)
  }

  async function submitWithServerAction(text: string) {
    const result = await askProjectQuestionAction(projectId, text)
    if (!result.success) {
      setError(result.error)
      resetStreamingState()
      return
    }

    resetStreamingState()
    startTransition(() => {
      router.refresh()
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    ask(question)
  }

  function ask(rawQuestion: string) {
    if (!rawQuestion.trim() || isPending || isStreaming) return

    const text = rawQuestion.trim()
    const now = currentTimestamp()
    const userId = `qa-local-user-${now}`
    const assistantId = `qa-local-assistant-${now + 1}`

    setError(null)
    setQuestion('')
    setStreamingSnapshot(EMPTY_SNAPSHOT)
    setStreamingFinalAnswer(null)
    setStreamingAssistantId(assistantId)
    streamingAssistantIdRef.current = assistantId

    const userMessage: UserQaMessage = {
      id: userId,
      role: 'user',
      content: text,
      timestamp: now,
    }
    const assistantMessage: AssistantQaMessage = {
      id: assistantId,
      role: 'assistant',
      content: EMPTY_STRUCTURED_ANSWER,
      timestamp: now + 1,
    }
    setLocalQaMessages((prev) => [...prev, userMessage, assistantMessage])

    const abortController = new AbortController()
    streamAbortRef.current = abortController

    startTransition(async () => {
      try {
        const handlers: Parameters<typeof consumeProjectQaStream>[2] = {
          onDelta: (accumulated) => {
            setStreamingSnapshot(parseStreamingAnswerSnapshot(accumulated))
          },
          onDone: ({ structuredAnswer }) => {
            const activeAssistantId = streamingAssistantIdRef.current
            if (!activeAssistantId) return

            setLocalQaMessages((prev) =>
              prev.map((message) => {
                if (message.id !== activeAssistantId || message.role !== 'assistant') return message
                return { ...message, content: structuredAnswer }
              }),
            )

            const hasCitations = getAssistantQaCitations(structuredAnswer).ranges.length > 0
            if (hasCitations) {
              setStreamingFinalAnswer(structuredAnswer)
              return
            }

            finishStreaming()
          },
          onError: (message) => {
            setError(message)
            setLocalQaMessages((prev) => prev.filter((message) => message.id !== assistantId))
            resetStreamingState()
          },
        }
        if (localQa) {
          await streamScriptedAnswer(localQa.answer(text), handlers, abortController.signal)
        } else {
          await consumeProjectQaStream(projectId, text, handlers, abortController.signal)
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return
        }
        if (err instanceof Error && err.message === 'STREAM_UNSUPPORTED') {
          setLocalQaMessages((prev) => prev.filter((message) => message.id !== userId && message.id !== assistantId))
          resetStreamingState()
          await submitWithServerAction(text)
          return
        }
        const message = err instanceof Error ? err.message : 'Failed to answer question.'
        setError(message)
        setLocalQaMessages((prev) => prev.filter((message) => message.id !== userId && message.id !== assistantId))
        resetStreamingState()
      }
    })
  }

  return (
    <section className={cn('flex h-full min-h-0 flex-col', className)}>
      {showHeader && (
        <div className="flex items-center justify-between shrink-0">
          <h3 className="text-sm font-semibold text-zinc-50">Q&A</h3>
          <span className="text-xs text-zinc-500">{localQaMessages.length}</span>
        </div>
      )}

      <div className="relative flex-1 min-h-0">
        <div
          ref={containerRef}
          className="h-full min-h-0 overflow-y-auto space-y-4 scrollbar-dark pt-[16px] pr-[8px] pb-[16px] pl-[8px] scroll-smooth"
          style={{ WebkitMaskImage: fadeShadowStyles.maskImage, maskImage: fadeShadowStyles.maskImage }}
        >
          {localQaMessages.length === 0 ? (
            <div className="rounded-card border border-dashed border-border-muted bg-surface-deep px-4 py-10 text-center text-sm text-text-dim">
              Ask a question about the transcript, chapter themes, or extracted insights to start the conversation.
            </div>
          ) : (
            <div className="space-y-4">
              {localQaMessages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex items-start gap-2.5 flex-row-reverse">
                      <div className="w-7 h-7 shrink-0 rounded-full bg-[#333333] flex items-center justify-center text-[8px] font-bold text-white uppercase select-none">
                        You
                      </div>
                      <div className="bg-surface-raised border border-border rounded-[14px_2px_14px_14px] p-2.5 text-xs text-white max-w-[80%] break-words">
                        {msg.content}
                      </div>
                    </div>
                  )
                }

                const isActiveStream = msg.id === streamingAssistantId
                const animateEntrance = !isActiveStream && msg.id === entrancingMessageId ? 'full' as const : false

                return (
                  <div key={msg.id} className="flex items-start gap-2.5">
                    <div className="w-7 h-7 shrink-0 rounded-full bg-accent flex items-center justify-center text-[8px] font-bold text-white uppercase select-none">
                      AI
                    </div>
                    <div className="bg-neutral-900 border border-border-subtle rounded-[2px_14px_14px_14px] p-2.5 text-xs text-text-button max-w-[80%] break-words space-y-3">
                      {isActiveStream ? (
                        <StreamingAnswerView
                          snapshot={streamingSnapshot}
                          finalAnswer={streamingFinalAnswer}
                          projectId={projectId}
                          onCitationClick={onCitationClick}
                          citationDials={citationDials}
                          onCitationsEntranceComplete={finishStreaming}
                        />
                      ) : (
                        <AnswerBlocksRenderer
                          content={msg.content}
                          projectId={projectId}
                          onCitationClick={onCitationClick}
                          citationDials={citationDials}
                          animateEntrance={animateEntrance}
                          onEntranceComplete={animateEntrance ? clearAssistantEntrance : undefined}
                        />
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <div ref={bottomRef} className="h-px w-full shrink-0" aria-hidden />
        </div>
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: fadeShadowStyles.overlayBackground }}
        />
      </div>

      {canAskQuestions && (
        <div className="shrink-0 pt-1">
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pb-2" role="group" aria-label="Suggested questions">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => ask(suggestion)}
                  disabled={isPending || isStreaming}
                  className="min-h-8 rounded-full border border-border bg-surface-panel px-3 py-1.5 text-left text-[11px] leading-snug text-text-secondary transition-[color,border-color,transform] hover:border-accent hover:text-text-primary active:scale-[0.97] disabled:opacity-40 pointer-coarse:min-h-10 motion-reduce:transition-none motion-reduce:active:scale-100"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={handleSubmit} className="relative">
            <div className="bg-surface-panel border border-border rounded-control h-11 px-2.5 flex items-center justify-between gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a question about this transcript..."
                aria-label="Ask a question about this transcript"
                className="flex-1 bg-transparent text-xs text-white placeholder:text-text-muted focus:outline-none border-none py-2"
                disabled={isPending || isStreaming}
              />
              <button
                type="submit"
                disabled={isPending || isStreaming || !question.trim()}
                aria-label="Send question"
                className="h-7 w-7 rounded-full bg-orange-500 text-white flex items-center justify-center gap-4 opacity-100 hover:brightness-110 active:scale-[0.96] transition-[filter,transform] disabled:opacity-40 shrink-0"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </div>
            {error && <p className="text-[10px] text-red-400 mt-1 pl-3">{error}</p>}
            {localQa && !error && <p className="mt-1.5 pl-3 text-[10px] leading-snug text-text-dim">{localQa.note}</p>}
          </form>
        </div>
      )}
    </section>
  )
}
