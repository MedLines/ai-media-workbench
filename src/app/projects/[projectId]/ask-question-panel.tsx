'use client'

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
}

export function AskQuestionPanel({ projectId, qaMessages, onCitationClick }: AskQuestionPanelProps) {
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
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-50">Q&A</h3>
        <span className="text-xs text-zinc-500">{qaMessages.length}</span>
      </div>

      <div className="space-y-4">
        {qaMessages.length > 0 && (
          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin">
            {qaMessages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="rounded-xl border border-white/5 bg-zinc-900/30 p-3 space-y-1">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">You</p>
                    <p className="text-sm font-medium text-zinc-100">{msg.content}</p>
                  </div>
                )
              }

              const content = msg.content
              const text = typeof content === 'string' ? content : content.text
              const citations = typeof content === 'string' ? { ranges: [] } : content.citations

              return (
                <div key={msg.id} className="rounded-xl border border-white/5 bg-zinc-900/50 p-4 space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Assistant</p>
                  <p className="text-sm leading-relaxed text-zinc-300">{text}</p>
                  {citations.ranges.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5 mt-3">
                      {citations.ranges.map((range, i) => (
                        <span key={`${range.segmentId}-${i}`} className="inline-flex items-center divide-x divide-white/10 rounded-md border border-white/5 bg-zinc-800/80 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => onCitationClick(range.startMs, range.endMs, range.segmentId)}
                            className="px-2 py-1 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/5 hover:text-zinc-50"
                            title="Play source"
                          >
                            {formatTime(range.startMs)}
                          </button>
                          <a
                            href={clipHref(projectId, range.startMs, range.endMs)}
                            download
                            className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-300"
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

        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question about this media..."
              className="flex-1 rounded-md border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-zinc-50 placeholder-zinc-500 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
              disabled={isPending}
            />
            <button
              type="submit"
              disabled={isPending || !question.trim()}
              className="rounded-md border border-white/10 bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-700 hover:text-zinc-50 disabled:opacity-50"
            >
              {isPending ? '...' : 'Ask'}
            </button>
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </form>
        {qaMessages.length > 0 && (
          <div className="pt-2 text-right">
            <ClearQaHistoryButton projectId={projectId} />
          </div>
        )}
      </div>
    </section>
  )
}
