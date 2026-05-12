'use client'

import { useState, useTransition } from 'react'
import type { SourceRange } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'
import { askProjectQuestionAction } from './actions'

interface AskQuestionPanelProps {
  projectId: string
  onCitationClick: (startMs: number, segmentId: string) => void
}

interface AnswerResult {
  answer: string
  citations: SourceRange[]
}

export function AskQuestionPanel({ projectId, onCitationClick }: AskQuestionPanelProps) {
  const [question, setQuestion] = useState('')
  const [answerResult, setAnswerResult] = useState<AnswerResult | null>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = question.trim()
    if (!trimmed) return
    setError(null)
    setAnswerResult(null)
    startTransition(async () => {
      const result = await askProjectQuestionAction(projectId, trimmed)
      if (result.success) {
        setAnswerResult({ answer: result.answer, citations: result.citations })
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="border rounded p-4 space-y-3">
      <h2 className="text-sm font-medium">Ask a question</h2>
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

      {answerResult && (
        <div className="space-y-2">
          <p className="text-sm">{answerResult.answer}</p>
          {answerResult.citations.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {answerResult.citations.map((cit, i) => (
                <button
                  key={`${cit.segmentId}-${i}`}
                  type="button"
                  onClick={() => onCitationClick(cit.startMs, cit.segmentId)}
                  className="text-xs bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded hover:bg-blue-100 cursor-pointer"
                  aria-label={`Seek to ${formatTime(cit.startMs)} – ${formatTime(cit.endMs)}`}
                >
                  {formatTime(cit.startMs)} – {formatTime(cit.endMs)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}