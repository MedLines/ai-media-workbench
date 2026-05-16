'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { Chapter, ExtractedItem, MediaKind, QaMessage, TranscriptSegment } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'
import { AskQuestionPanel } from './ask-question-panel'
import { TranscriptSegmentRow } from './transcript-segment-row'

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
  mediaKind: MediaKind
}

export function ProjectWorkbench({
  projectId,
  segments,
  extractedItems,
  chapters,
  qaMessages,
  mediaSrc,
  mediaKind,
}: ProjectWorkbenchProps) {
  const mediaRef = useRef<HTMLMediaElement>(null)
  const segmentRefs = useRef<Map<string, HTMLElement>>(new Map())
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [highlightedSegmentId, setHighlightedSegmentId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeMatchIndex, setActiveMatchIndex] = useState(0)
  const [activeRange, setActiveRange] = useState<ActiveRange | null>(null)
  const [localSegments, setLocalSegments] = useState(segments)

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const matchedSegmentIds = useMemo(() => {
    if (!normalizedQuery) return []
    const ids: string[] = []
    for (const seg of localSegments) {
      const haystack = `${seg.text} ${seg.speaker ?? ''}`.toLowerCase()
      if (haystack.includes(normalizedQuery)) {
        ids.push(seg.id)
      }
    }
    return ids
  }, [localSegments, normalizedQuery])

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
    const audio = mediaRef.current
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
    const audio = mediaRef.current
    if (!audio || !activeRange) return
    if (audio.currentTime >= activeRange.endMs / 1000) {
      audio.pause()
      setActiveRange(null)
    }
  }, [activeRange])

  useEffect(() => {
    const audio = mediaRef.current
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
    <div className="space-y-8">
      {/* SOURCE AREA */}
      <section className="overflow-hidden rounded-xl border border-white/10 bg-black">
        {mediaKind === 'video' ? (
          <video ref={mediaRef as React.RefObject<HTMLVideoElement>} controls src={mediaSrc} className="w-full aspect-video" />
        ) : (
          <div className="p-4 bg-zinc-900">
            <audio ref={mediaRef as React.RefObject<HTMLAudioElement>} controls src={mediaSrc} className="w-full" />
          </div>
        )}
      </section>

      {/* WORKING SURFACE */}
      <section className="rounded-xl border border-white/10 bg-zinc-900/80 shadow-sm">
        <div className="flex flex-col gap-3 border-b border-white/10 bg-zinc-900/50 p-4 sm:flex-row sm:items-center sm:justify-between rounded-t-xl">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-zinc-50">Transcript</h2>
            <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-400">
              {localSegments.length} segments
            </span>
          </div>
          
          {localSegments.length > 0 && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-48 rounded-md border border-white/10 bg-zinc-950 px-3 py-1.5 text-sm text-zinc-50 placeholder-zinc-500 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
              />
              {matchedSegmentIds.length > 0 && (
                <div className="flex items-center gap-1 text-xs">
                  <span className="px-2 text-zinc-400">
                    {safeMatchIndex + 1}/{matchedSegmentIds.length}
                  </span>
                  <button
                    type="button"
                    onClick={handlePrevMatch}
                    className="rounded-md border border-white/10 bg-zinc-800 px-2 py-1.5 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-50"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={handleNextMatch}
                    className="rounded-md border border-white/10 bg-zinc-800 px-2 py-1.5 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-50"
                  >
                    ↓
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-4">
          {localSegments.length === 0 ? (
            <div className="rounded-md border border-dashed border-white/10 bg-zinc-900/50 px-4 py-6 text-center text-sm text-zinc-500">
              No transcript yet. Start processing to generate searchable transcript segments.
            </div>
          ) : (
            <ol className="space-y-1 text-sm max-h-[600px] overflow-y-auto pr-2 scrollbar-thin">
              {localSegments.map((seg) => {
                const isMatch = matchSet ? matchSet.has(seg.id) : true
                const isActiveMatch = activeSegmentId === seg.id
                const isSelected = selectedId === seg.id
                const isHighlighted = highlightedSegmentId === seg.id
                const isPlaying = activeRange?.segmentId === seg.id
                return (
                  <TranscriptSegmentRow
                    key={seg.id}
                    seg={seg}
                    projectId={projectId}
                    isMatch={isMatch}
                    isActiveMatch={isActiveMatch}
                    isSelected={isSelected}
                    isHighlighted={isHighlighted}
                    isPlaying={isPlaying}
                    highlightedText={matchSet ? highlightMatches(seg.text, normalizedQuery) : seg.text}
                    highlightedSpeaker={matchSet && seg.speaker ? highlightMatches(seg.speaker, normalizedQuery) : null}
                    onSegmentClick={handleSegmentClick}
                    onSegmentEdited={(segmentId, newText, newSpeaker) => {
                      setLocalSegments((prev) =>
                        prev.map((s) =>
                          s.id === segmentId ? { ...s, text: newText, speaker: newSpeaker } : s,
                        ),
                      )
                      startTransition(() => {
                        router.refresh()
                      })
                    }}
                    refCallback={(el) => {
                      if (el) segmentRefs.current.set(seg.id, el)
                      else segmentRefs.current.delete(seg.id)
                    }}
                  />
                )
              })}
            </ol>
          )}
        </div>
      </section>

      {segments.length > 0 && (
        <div className="pt-8 space-y-8">
          <div className="border-b border-white/10 pb-4">
            <h2 className="text-xl font-semibold text-zinc-50">Generated content</h2>
            <p className="text-sm text-zinc-400 mt-1">Review highlights, outlines, and ask questions about the media.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            <div className="space-y-6">
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-zinc-50">Chapters</h3>
                  <span className="text-xs text-zinc-500">{chapters.length}</span>
                </div>

                {chapters.length === 0 ? (
                  <div className="rounded-md border border-dashed border-white/10 bg-zinc-900/30 px-4 py-6 text-sm text-zinc-500">
                    No chapters yet. Generate chapters from the sidebar.
                  </div>
                ) : (
                  <ol className="space-y-3 relative before:absolute before:inset-y-0 before:left-[3px] before:w-px before:bg-white/10">
                    {chapters.map((ch) => (
                      <li
                        key={ch.id}
                        className="cursor-pointer group relative pl-5 transition-colors"
                        onClick={() => handleChapterClick(ch)}
                      >
                        <div className="absolute left-0 top-1.5 w-[7px] h-[7px] rounded-full bg-zinc-700 group-hover:bg-zinc-400 transition-colors" />
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs tabular-nums text-zinc-500">
                              {formatTime(ch.startMs)}
                            </span>
                            <span className="text-sm font-medium text-zinc-200 group-hover:text-zinc-50">{ch.title}</span>
                            <a
                              href={clipHref(projectId, ch.startMs, ch.endMs)}
                              download
                              onClick={(e) => e.stopPropagation()}
                              className="ml-auto opacity-0 transition-opacity group-hover:opacity-100 rounded-md bg-zinc-800/80 px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200"
                              title="Download clip"
                            >
                              Clip
                            </a>
                          </div>
                          <p className="text-sm leading-relaxed text-zinc-400">{ch.summary}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
              
              <AskQuestionPanel
                projectId={projectId}
                qaMessages={qaMessages}
                onCitationClick={handleCitationClick}
              />
            </div>

            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-50">Extracted items</h3>
                <span className="text-xs text-zinc-500">{extractedItems.length}</span>
              </div>

              {extractedItems.length === 0 ? (
                <div className="rounded-md border border-dashed border-white/10 bg-zinc-900/30 px-4 py-6 text-sm text-zinc-500">
                  No extracted items yet. Run item generation from the sidebar.
                </div>
              ) : (
                <div className="space-y-4">
                  {extractedItems.map((item) => (
                    <article key={item.id} className="rounded-xl border border-white/10 bg-zinc-900/50 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                          {extractedItemTypeLabel[item.type]}
                        </span>
                        <span className="text-xs tabular-nums text-zinc-500">
                          {formatTime(item.timestamp)}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-zinc-100">{item.title}</h4>
                        <p className="text-sm leading-relaxed text-zinc-300">{item.content}</p>
                      </div>
                      {item.citations.ranges.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                          {item.citations.ranges.map((range, rangeIndex) => (
                            <span key={`${range.segmentId}-${rangeIndex}`} className="inline-flex items-center divide-x divide-white/10 rounded-md border border-white/5 bg-zinc-800/80 overflow-hidden">
                              <button
                                type="button"
                                onClick={() => handleCitationClick(range.startMs, range.endMs, range.segmentId)}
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
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
