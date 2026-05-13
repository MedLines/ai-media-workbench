'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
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
  const router = useRouter()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = question.trim()
    if (!trimmed) return
    setError(null)
    startTransition(async () => {
      const result = await askProjectQuestionAction(projectId, trimmed)
      if (result.success) {
        setQuestion('')
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="border rounded p-4 space-y-3">
      <h2 className="text-sm font-medium">Ask a question</h2>

      {qaMessages.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500">{qaMessages.length} message{qaMessages.length !== 1 ? 's' : ''}</span>
            <ClearQaHistoryButton projectId={projectId} />
          </div>
          {qaMessages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="text-sm text-gray-800 pl-3 border-l-2 border-gray-300">
                  {msg.content}
                </div>
              )
            }

            const content = msg.content
            const text = typeof content === 'string' ? content : content.text
            const citations = typeof content === 'string' ? { ranges: [] } : content.citations

            return (
              <div key={msg.id} className="text-sm space-y-1">
                <p>{text}</p>
                {citations.ranges.length > 0 && (
                  <div className="flex flex-wrap gap-1">
{citations.ranges.map((range, i) => (
                      <span key={`${range.segmentId}-${i}`} className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onCitationClick(range.startMs, range.endMs, range.segmentId)}
                          className="text-xs bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded hover:bg-blue-100 cursor-pointer"
                          aria-label={`Play ${formatTime(range.startMs)} – ${formatTime(range.endMs)}`}
                        >
                          {formatTime(range.startMs)} – {formatTime(range.endMs)}
                        </button>
                        <a
                          href={clipHref(projectId, range.startMs, range.endMs)}
                          download
                          className="text-gray-300 hover:text-gray-600 text-xs"
                          aria-label={`Download clip ${formatTime(range.startMs)} – ${formatTime(range.endMs)}`}
                        >
                          ⬇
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

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about the transcript..."
          className="flex-1 border rounded px-2 py-1 text-sm"
          disabled={isPending}
        />
        <button
          type="submit"
          disabled={isPending || !question.trim()}
          className="bg-blue-600 text-white rounded px-4 py-1 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {isPending ? 'Thinking...' : 'Ask'}
        </button>
      </form>

      {error && (
        <p className="text-red-600 text-sm">{error}</p>
      )}
    </div>
  )
}