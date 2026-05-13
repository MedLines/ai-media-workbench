'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Chapter, ExtractedItem, QaMessage, TranscriptSegment } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'
import { AskQuestionPanel } from './ask-question-panel'

const extractedItemTypeLabel: Record<ExtractedItem['type'], string> = {
  quote: 'Quote',
  insight: 'Insight',
  key_moment: 'Key moment',
}

interface ActiveRange {
  startMs: number
  endMs: number
  segmentId: string | null
}

function clipHref(projectId: string, startMs: number, endMs: number): string {
  return `/projects/${projectId}/clip?startMs=${startMs}&endMs=${endMs}`
}

function highlightMatches(text: string, query: string): React.ReactNode {
  if (!query) return text
  const lowerText = text.toLowerCase()
  const parts: React.ReactNode[] = []
  let lastIndex = 0
  let key = 0
  let matchIndex = lowerText.indexOf(query)
  while (matchIndex !== -1) {
    if (matchIndex > lastIndex) {
      parts.push(text.slice(lastIndex, matchIndex))
    }
    parts.push(
      <mark key={key++} className="bg-yellow-200 rounded px-0.5">
        {text.slice(matchIndex, matchIndex + query.length)}
      </mark>
    )
    lastIndex = matchIndex + query.length
    matchIndex = lowerText.indexOf(query, lastIndex)
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }
  return parts.length > 0 ? <>{parts}</> : text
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
  const segmentRefs = useRef<Map<string, HTMLElement>>(new Map())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [highlightedSegmentId, setHighlightedSegmentId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeMatchIndex, setActiveMatchIndex] = useState(0)
  const [activeRange, setActiveRange] = useState<ActiveRange | null>(null)

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const matchedSegmentIds = useMemo(() => {
    if (!normalizedQuery) return []
    const ids: string[] = []
    for (const seg of segments) {
      const haystack = `${seg.text} ${seg.speaker ?? ''}`.toLowerCase()
      if (haystack.includes(normalizedQuery)) {
        ids.push(seg.id)
      }
    }
    return ids
  }, [segments, normalizedQuery])

  const matchSet = useMemo(() => {
    if (!normalizedQuery) return null
    return new Set(matchedSegmentIds)
  }, [normalizedQuery, matchedSegmentIds])

  const safeMatchIndex = matchedSegmentIds.length > 0
    ? Math.min(activeMatchIndex, matchedSegmentIds.length - 1)
    : 0

  const activeSegmentId = normalizedQuery && matchedSegmentIds.length > 0
    ? matchedSegmentIds[safeMatchIndex]
    : null

  useEffect(() => {
    if (!activeSegmentId) return
    const el = segmentRefs.current.get(activeSegmentId)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [activeSegmentId])

  const playRange = useCallback((startMs: number, endMs: number, segmentId: string | null) => {
    const audio = audioRef.current
    if (!audio) return
    if (endMs <= startMs) {
      audio.currentTime = startMs / 1000
      if (audio.paused) audio.play().catch(() => {})
      return
    }
    setActiveRange({ startMs, endMs, segmentId })
    audio.currentTime = startMs / 1000
    if (audio.paused) audio.play().catch(() => {})
    if (segmentId) {
      setHighlightedSegmentId(segmentId)
      setSelectedId(null)
    }
  }, [])

  const handleTimeUpdate = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !activeRange) return
    if (audio.currentTime >= activeRange.endMs / 1000) {
      audio.pause()
      setActiveRange(null)
    }
  }, [activeRange])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.addEventListener('timeupdate', handleTimeUpdate)
    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate)
    }
  }, [handleTimeUpdate])

  function handleSegmentClick(seg: TranscriptSegment) {
    playRange(seg.startMs, seg.endMs, seg.id)
    setSelectedId(seg.id)
    setHighlightedSegmentId(null)
  }

  function handleCitationClick(startMs: number, endMs: number, segmentId: string) {
    playRange(startMs, endMs, segmentId)
  }

  function handleChapterClick(ch: Chapter) {
    playRange(ch.startMs, ch.endMs, null)
    setHighlightedSegmentId(null)
    setSelectedId(null)
  }

  function handleSearchChange(value: string) {
    setSearchQuery(value)
    setActiveMatchIndex(0)
  }

  function handleNextMatch() {
    if (matchedSegmentIds.length === 0) return
    setActiveMatchIndex((safeMatchIndex + 1) % matchedSegmentIds.length)
  }

  function handlePrevMatch() {
    if (matchedSegmentIds.length === 0) return
    setActiveMatchIndex((safeMatchIndex - 1 + matchedSegmentIds.length) % matchedSegmentIds.length)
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
          {normalizedQuery && matchedSegmentIds.length > 0 && (
            <span className="text-xs text-gray-500">
              {safeMatchIndex + 1} of {matchedSegmentIds.length}
            </span>
          )}
          {normalizedQuery && matchedSegmentIds.length === 0 && (
            <span className="text-xs text-gray-400">No matches</span>
          )}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Search transcript…"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="flex-1 border rounded px-2 py-1 text-sm"
          />
          {matchedSegmentIds.length > 0 && (
            <>
              <button
                type="button"
                onClick={handlePrevMatch}
                className="border rounded px-2 py-1 text-sm hover:bg-gray-50 cursor-pointer"
                aria-label="Previous match"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={handleNextMatch}
                className="border rounded px-2 py-1 text-sm hover:bg-gray-50 cursor-pointer"
                aria-label="Next match"
              >
                ›
              </button>
            </>
          )}
        </div>
        <ol className="space-y-1 text-sm">
          {segments.map((seg) => {
            const isMatch = matchSet ? matchSet.has(seg.id) : true
            const isActiveMatch = activeSegmentId === seg.id
            const isSelected = selectedId === seg.id
            const isHighlighted = highlightedSegmentId === seg.id
            const isPlaying = activeRange?.segmentId === seg.id
            return (
              <li
                key={seg.id}
                ref={(el) => {
                  if (el) segmentRefs.current.set(seg.id, el)
                  else segmentRefs.current.delete(seg.id)
                }}
                onClick={() => handleSegmentClick(seg)}
                className={`flex gap-2 cursor-pointer rounded px-1 -mx-1 ${
                  isSelected
                    ? 'bg-blue-50 outline outline-1 outline-blue-300'
                    : isHighlighted
                      ? 'bg-yellow-50 outline outline-1 outline-yellow-300'
                      : isPlaying
                        ? 'bg-green-50 outline outline-1 outline-green-400'
                        : isActiveMatch
                          ? 'bg-yellow-50 outline outline-1 outline-yellow-400'
                          : isMatch
                            ? 'hover:bg-gray-50'
                            : 'opacity-50 hover:bg-gray-50'
                }`}
              >
                <span className="tabular-nums shrink-0 text-gray-400">
                  {formatTime(seg.startMs)} – {formatTime(seg.endMs)}
                </span>
                <a
                  href={clipHref(projectId, seg.startMs, seg.endMs)}
                  download
                  onClick={(e) => e.stopPropagation()}
                  className="text-gray-300 hover:text-gray-600 text-xs shrink-0"
                  aria-label={`Download clip ${formatTime(seg.startMs)} – ${formatTime(seg.endMs)}`}
                >
                  ⬇
                </a>
                {seg.speaker && (
                  <span className={`shrink-0 ${isMatch ? 'text-blue-600' : 'text-blue-300'}`}>
                    {matchSet ? highlightMatches(seg.speaker, normalizedQuery) : seg.speaker}:
                  </span>
                )}
                <span>
                  {matchSet ? highlightMatches(seg.text, normalizedQuery) : seg.text}
                </span>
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
                    <span key={`${range.segmentId}-${rangeIndex}`} className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleCitationClick(range.startMs, range.endMs, range.segmentId)}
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
                onClick={() => handleChapterClick(ch)}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs tabular-nums text-gray-400">
                    {formatTime(ch.startMs)} – {formatTime(ch.endMs)}
                  </span>
                  <a
                    href={clipHref(projectId, ch.startMs, ch.endMs)}
                    download
                    onClick={(e) => e.stopPropagation()}
                    className="text-gray-300 hover:text-gray-600 text-xs"
                    aria-label={`Download clip ${formatTime(ch.startMs)} – ${formatTime(ch.endMs)}`}
                  >
                    ⬇
                  </a>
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