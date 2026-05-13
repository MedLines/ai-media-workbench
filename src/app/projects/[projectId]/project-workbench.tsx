'use client'

import { useMemo, useRef, useState } from 'react'
import type { Chapter, ExtractedItem, QaMessage, TranscriptSegment } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'
import { AskQuestionPanel } from './ask-question-panel'

const extractedItemTypeLabel: Record<ExtractedItem['type'], string> = {
  quote: 'Quote',
  insight: 'Insight',
  key_moment: 'Key moment',
}

interface ProjectWorkbenchProps {
  projectId: string
  segments: TranscriptSegment[]
  extractedItems: ExtractedItem[]
  chapters: Chapter[]
  qaMessages: QaMessage[]
  mediaSrc: string
}

export function ProjectWorkbench({
  projectId,
  segments,
  extractedItems,
  chapters,
  qaMessages,
  mediaSrc,
}: ProjectWorkbenchProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [highlightedSegmentId, setHighlightedSegmentId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const matchSet = useMemo(() => {
    if (!normalizedQuery) return null
    const matches = new Set<string>()
    for (const seg of segments) {
      const haystack = `${seg.text} ${seg.speaker ?? ''}`.toLowerCase()
      if (haystack.includes(normalizedQuery)) {
        matches.add(seg.id)
      }
    }
    return matches
  }, [segments, normalizedQuery])

  function seekTo(startMs: number) {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = startMs / 1000
    if (audio.paused) {
      audio.play().catch(() => {})
    }
  }

  function handleSegmentClick(seg: TranscriptSegment) {
    seekTo(seg.startMs)
    setSelectedId(seg.id)
    setHighlightedSegmentId(null)
  }

  function handleCitationClick(startMs: number, segmentId: string) {
    seekTo(startMs)
    setHighlightedSegmentId(segmentId)
    setSelectedId(null)
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-medium mb-2">Media</h2>
        <audio ref={audioRef} controls src={mediaSrc} className="w-full" />
      </div>

      <div className="border rounded p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">Transcript</h2>
          {matchSet && (
            <span className="text-xs text-gray-500">
              {matchSet.size} / {segments.length}
            </span>
          )}
        </div>
        <input
          type="text"
          placeholder="Search transcript…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full border rounded px-2 py-1 text-sm"
        />
        <ol className="space-y-1 text-sm">
          {segments.map((seg) => {
            const isMatch = matchSet ? matchSet.has(seg.id) : true
            const isSelected = selectedId === seg.id
            const isHighlighted = highlightedSegmentId === seg.id
            return (
              <li
                key={seg.id}
                onClick={() => handleSegmentClick(seg)}
                className={`flex gap-2 cursor-pointer rounded px-1 -mx-1 ${
                  isSelected
                    ? 'bg-blue-50 outline outline-1 outline-blue-300'
                    : isHighlighted
                      ? 'bg-yellow-50 outline outline-1 outline-yellow-300'
                      : isMatch
                        ? 'hover:bg-gray-50'
                        : 'text-gray-300 hover:bg-gray-50'
                }`}
              >
                <span
                  className={`tabular-nums shrink-0 ${
                    isMatch ? 'text-gray-400' : 'text-gray-300'
                  }`}
                >
                  {formatTime(seg.startMs)} – {formatTime(seg.endMs)}
                </span>
                {seg.speaker && (
                  <span
                    className={`shrink-0 ${
                      isMatch ? 'text-blue-600' : 'text-blue-300'
                    }`}
                  >
                    {seg.speaker}:
                  </span>
                )}
                <span>{seg.text}</span>
              </li>
            )
          })}
        </ol>
      </div>

      {segments.length > 0 && (
        <AskQuestionPanel
          projectId={projectId}
          qaMessages={qaMessages}
          onCitationClick={handleCitationClick}
        />
      )}

      {extractedItems.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-medium">Extracted items</h2>
          {extractedItems.map((item) => (
            <div key={item.id} className="border rounded p-3 space-y-1">
              <div className="flex items-center gap-2">
                <span className="bg-gray-100 text-gray-600 text-xs font-medium px-1.5 py-0.5 rounded">
                  {extractedItemTypeLabel[item.type]}
                </span>
                <span className="text-xs tabular-nums text-gray-400">
                  {formatTime(item.timestamp)}
                </span>
              </div>
              <h3 className="text-sm font-medium">{item.title}</h3>
              <p className="text-sm text-gray-600">{item.content}</p>
              {item.citations.ranges.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {item.citations.ranges.map((range, rangeIndex) => (
                    <button
                      key={`${range.segmentId}-${rangeIndex}`}
                      type="button"
                      onClick={() => handleCitationClick(range.startMs, range.segmentId)}
                      className="text-xs bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded hover:bg-blue-100 cursor-pointer"
                      aria-label={`Seek to ${formatTime(range.startMs)} – ${formatTime(range.endMs)}`}
                    >
                      {formatTime(range.startMs)} – {formatTime(range.endMs)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {chapters.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium">Chapters</h2>
          <ol className="space-y-1">
            {chapters.map((ch) => (
              <li
                key={ch.id}
                className="border rounded p-3 space-y-1 cursor-pointer hover:bg-gray-50"
                onClick={() => {
                  seekTo(ch.startMs)
                  setHighlightedSegmentId(null)
                  setSelectedId(null)
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs tabular-nums text-gray-400">
                    {formatTime(ch.startMs)} – {formatTime(ch.endMs)}
                  </span>
                </div>
                <h3 className="text-sm font-medium">{ch.title}</h3>
                <p className="text-sm text-gray-600">{ch.summary}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}