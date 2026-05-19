'use client'

import { cn } from '@/lib/utils'
import { useState, useTransition } from 'react'
import type { QaMessage } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'
import { askProjectQuestionAction } from './actions'
import { ClearQaHistoryButton } from './clear-qa-history-button'

function clipHref(projectId: string, startMs: number, endMs: number): string {
  return `/projects/${projectId}/clip?startMs=${startMs}&endMs=${endMs}`
}

interface AskQuestionPanelProps {
  projectId: string
  qaMessages: QaMessage[]
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  showHeader?: boolean
  className?: string
}

export function AskQuestionPanel({
  projectId,
  qaMessages,
  onCitationClick,
  showHeader = true,
  className,
}: AskQuestionPanelProps) {
  const [question, setQuestion] = useState('')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!question.trim()) return

    setError(null)
    startTransition(async () => {
      const result = await askProjectQuestionAction(projectId, question)
      if (result.success) {
        setQuestion('')
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <section className={cn('flex h-full min-h-0 flex-col gap-4', className)}>
      {showHeader && (
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-50">Q&A</h3>
          <span className="text-xs text-zinc-500">{qaMessages.length}</span>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="min-h-0 flex-1 overflow-y-auto pr-2 scrollbar-thin">
          {qaMessages.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-[#303236] bg-[#090909] px-4 py-10 text-sm text-[#707070]">
              Ask a question about the transcript, chapter themes, or extracted insights to start the conversation.
            </div>
          ) : (
            <div className="space-y-3">
              {qaMessages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="ml-auto max-w-[85%] space-y-1 rounded-[18px] border border-[#2a2a2a] bg-[#151515] p-4">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">You</p>
                      <p className="text-sm font-medium text-zinc-100">{msg.content}</p>
                    </div>
                  )
                }

                const content = msg.content
                const text = typeof content === 'string' ? content : content.text
                const citations = typeof content === 'string' ? { ranges: [] } : content.citations

                return (
                  <div key={msg.id} className="mr-auto max-w-[92%] space-y-3 rounded-[18px] border border-[#202020] bg-[#111111] p-4">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Assistant</p>
                    <p className="text-sm leading-relaxed text-zinc-300">{text}</p>
                    {citations.ranges.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-2 border-t border-[#202020] pt-3">
                        {citations.ranges.map((range, i) => (
                          <span key={`${range.segmentId}-${i}`} className="inline-flex items-center divide-x divide-[#303236] overflow-hidden rounded-full border border-[#303236] bg-[#151515]">
                            <button
                              type="button"
                              onClick={() => onCitationClick(range.startMs, range.endMs, range.segmentId)}
                              className="px-2.5 py-1 text-xs font-medium tabular-nums text-[#ff6a1a] transition-[background-color,color] hover:bg-[#ff6a1a] hover:text-[#050505]"
                              title="Play source"
                            >
                              {formatTime(range.startMs)}
                            </button>
                            <a
                              href={clipHref(projectId, range.startMs, range.endMs)}
                              download
                              className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#777777] transition-[background-color,color] hover:bg-[#171717] hover:text-[#cfcfcf]"
                              title="Download clip"
                            >
                              Clip
                            </a>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="border-t border-[#202020] pt-4">
          <form onSubmit={handleSubmit} className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a question about this media..."
                className="flex-1 rounded-[14px] border border-[#303236] bg-[#090909] px-3 py-2.5 text-sm text-zinc-50 placeholder-zinc-500 transition-[border-color] focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
                disabled={isPending}
              />
              <button
                type="submit"
                disabled={isPending || !question.trim()}
                className="rounded-[14px] border border-[#303236] bg-[#151515] px-4 py-2 text-sm font-medium text-zinc-300 transition-[border-color,color] hover:border-[#ff6a1a] hover:text-zinc-50 active:scale-[0.96] disabled:opacity-50"
              >
                {isPending ? '...' : 'Ask'}
              </button>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
          </form>
          {qaMessages.length > 0 && (
            <div className="pt-3 text-right">
              <ClearQaHistoryButton projectId={projectId} />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
