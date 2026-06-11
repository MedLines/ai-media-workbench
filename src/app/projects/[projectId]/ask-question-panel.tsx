'use client'

import { cn } from '@/lib/utils'
import { useState, useTransition, useMemo } from 'react'
import type { QaMessage } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'
import { askProjectQuestionAction } from './actions'
import { ArrowUp, Scissors, Play, Loader2 } from 'lucide-react'
import type { ButtonDials } from './button-dials'
import type { FadeShadowStyles } from './fade-shadow-dials'

function clipHref(projectId: string, startMs: number, endMs: number): string {
  return `/projects/${projectId}/clip?startMs=${startMs}&endMs=${endMs}`
}

interface AskQuestionPanelProps {
  projectId: string
  qaMessages: QaMessage[]
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  showHeader?: boolean
  className?: string
  fadeShadowStyles: FadeShadowStyles
  citationDials: ButtonDials['citation']
}

export function AskQuestionPanel({
  projectId,
  qaMessages,
  onCitationClick,
  showHeader = true,
  className,
  fadeShadowStyles,
  citationDials,
}: AskQuestionPanelProps) {
  const [question, setQuestion] = useState('')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null)

  const lastUserMsg = useMemo(() => {
    return [...qaMessages].reverse().find(m => m.role === 'user')
  }, [qaMessages])

  const showOptimistic = pendingQuestion !== null && lastUserMsg?.content !== pendingQuestion

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!question.trim()) return

    const text = question.trim()
    setError(null)
    setPendingQuestion(text)
    setQuestion('')

    startTransition(async () => {
      const result = await askProjectQuestionAction(projectId, text)
      if (!result.success) {
        setError(result.error)
        setPendingQuestion(null)
      }
    })
  }

  return (
    <section className={cn('flex h-full min-h-0 flex-col', className)}>
      {showHeader && (
        <div className="flex items-center justify-between shrink-0">
          <h3 className="text-sm font-semibold text-zinc-50">Q&A</h3>
          <span className="text-xs text-zinc-500">{qaMessages.length}</span>
        </div>
      )}

      <div className="relative flex-1 min-h-0">
        <div
          className="h-full min-h-0 overflow-y-auto space-y-4 scrollbar-dark pt-[16px] pr-[8px] pb-[16px] pl-[8px]"
          style={{ WebkitMaskImage: fadeShadowStyles.maskImage, maskImage: fadeShadowStyles.maskImage }}
        >
          {qaMessages.length === 0 && !showOptimistic ? (
            <div className="rounded-card border border-dashed border-border-muted bg-surface-deep px-4 py-10 text-center text-sm text-text-dim">
              Ask a question about the transcript, chapter themes, or extracted insights to start the conversation.
            </div>
          ) : (
            <div className="space-y-4">
            {qaMessages.map((msg) => {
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

                const content = msg.content
                const text = typeof content === 'string' ? content : content.text
                const citations = typeof content === 'string' ? { ranges: [] } : content.citations

                return (
                  <div key={msg.id} className="flex items-start gap-2.5">
                    <div className="w-7 h-7 shrink-0 rounded-full bg-accent flex items-center justify-center text-[8px] font-bold text-white uppercase select-none">
                      AI
                    </div>
<div className="bg-neutral-900 border border-border-subtle rounded-[2px_14px_14px_14px] p-2.5 text-xs text-text-button max-w-[80%] break-words space-y-3">
                      <p className="leading-relaxed">{text}</p>
                      {citations.ranges.length > 0 && (
                        <div className="mt-1 grid grid-cols-1 gap-2 border-t border-border-subtle pt-2.5 @sm/sidebar:grid-cols-2">
                          {citations.ranges.map((range, i) => (
                            <div key={`${range.segmentId}-${i}`} className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => onCitationClick(range.startMs, range.endMs, range.segmentId)}
                                className="flex-1 flex items-center justify-center gap-1 px-2 py-1 font-semibold transition"
                                style={{
                                  backgroundColor: citationDials.bgColor,
                                  boxShadow: `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.borderColor}`,
                                  color: citationDials.textColor,
                                  fontSize: citationDials.fontSize,
                                  borderRadius: parseFloat(citationDials.borderRadius) || 0,
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.hoverBorderColor}`
                                  e.currentTarget.style.backgroundColor = citationDials.hoverBgColor
                                  e.currentTarget.style.color = citationDials.hoverTextColor
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.borderColor}`
                                  e.currentTarget.style.backgroundColor = citationDials.bgColor
                                  e.currentTarget.style.color = citationDials.textColor
                                }}
                                title="Play source"
                              >
                                <Play className="h-[10px] w-[10px]" />
                                {formatTime(range.startMs)}
                              </button>
                              <a
                                href={clipHref(projectId, range.startMs, range.endMs)}
                                download
                                className="flex-1 flex items-center justify-center gap-1 px-2 py-1 font-semibold transition"
                                style={{
                                  backgroundColor: citationDials.bgColor,
                                  boxShadow: `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.borderColor}`,
                                  color: citationDials.textColor,
                                  fontSize: citationDials.fontSize,
                                  borderRadius: parseFloat(citationDials.borderRadius) || 0,
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.hoverBorderColor}`
                                  e.currentTarget.style.backgroundColor = citationDials.hoverBgColor
                                  e.currentTarget.style.color = citationDials.hoverTextColor
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(citationDials.borderWidth) || 0}px ${citationDials.borderColor}`
                                  e.currentTarget.style.backgroundColor = citationDials.bgColor
                                  e.currentTarget.style.color = citationDials.textColor
                                }}
                                title="Download clip"
                              >
                                <Scissors className="h-[10px] w-[10px]" />
                                Clip
                              </a>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}

            {showOptimistic && (
              <>
                <div className="flex items-start gap-2.5 flex-row-reverse">
                  <div className="w-7 h-7 shrink-0 rounded-full bg-[#333333] flex items-center justify-center text-[8px] font-bold text-white uppercase select-none">
                    You
                  </div>
                  <div className="bg-surface-raised border border-border rounded-[14px_2px_14px_14px] p-2.5 text-xs text-white max-w-[80%] break-words">
                    {pendingQuestion}
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 shrink-0 rounded-full bg-accent flex items-center justify-center text-[8px] font-bold text-white uppercase select-none">
                    AI
                  </div>
                  <div className="bg-neutral-900 border border-border-subtle rounded-[2px_14px_14px_14px] p-2.5 text-xs text-text-button max-w-[80%] break-words space-y-3">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-3 w-3 animate-spin text-accent" />
                      <span className="text-text-muted">Thinking</span>
                    </div>
                  </div>
                </div>
              </>
            )}
            </div>
          )}
        </div>
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: fadeShadowStyles.overlayBackground }}
        />
      </div>

      <div className="shrink-0 pt-1">
        <form onSubmit={handleSubmit} className="relative">
          <div className="bg-surface-panel border border-border rounded-control h-11 px-2.5 flex items-center justify-between gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question about this transcript..."
              className="flex-1 bg-transparent text-xs text-white placeholder:text-text-muted focus:outline-none border-none py-2"
              disabled={isPending}
            />
            <button
              type="submit"
              disabled={isPending || !question.trim()}
              className="h-7 w-7 rounded-full bg-orange-500 text-white flex items-center justify-center gap-4 opacity-100 hover:brightness-110 active:scale-95 transition disabled:opacity-40 shrink-0"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          </div>
          {error && <p className="text-[10px] text-red-400 mt-1 pl-3">{error}</p>}
        </form>
      </div>
    </section>
  )
}
