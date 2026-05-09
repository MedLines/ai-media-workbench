'use client'

import { useMemo, useRef, useState } from 'react'
import type { TranscriptSegment } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'

interface ProjectMediaTranscriptProps {
  projectId: string
  segments: TranscriptSegment[]
  mediaSrc: string
}

export function ProjectMediaTranscript({
  segments,
  mediaSrc,
}: ProjectMediaTranscriptProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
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

  function handleSegmentClick(seg: TranscriptSegment) {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = seg.startMs / 1000
    if (audio.paused) {
      audio.play().catch(() => {})
    }
    setSelectedId(seg.id)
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
            return (
              <li
                key={seg.id}
                onClick={() => handleSegmentClick(seg)}
                className={`flex gap-2 cursor-pointer rounded px-1 -mx-1 ${
                  isSelected
                    ? 'bg-blue-50 outline outline-1 outline-blue-300'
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
    </div>
  )
}