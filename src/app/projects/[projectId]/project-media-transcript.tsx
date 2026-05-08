'use client'

import { useRef, useState } from 'react'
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
        <h2 className="text-sm font-medium">Transcript</h2>
        <ol className="space-y-1 text-sm">
          {segments.map((seg) => (
            <li
              key={seg.id}
              onClick={() => handleSegmentClick(seg)}
              className={`flex gap-2 cursor-pointer rounded px-1 -mx-1 ${
                selectedId === seg.id
                  ? 'bg-blue-50 outline outline-1 outline-blue-300'
                  : 'hover:bg-gray-50'
              }`}
            >
              <span className="text-gray-400 tabular-nums shrink-0">
                {formatTime(seg.startMs)} – {formatTime(seg.endMs)}
              </span>
              {seg.speaker && (
                <span className="text-blue-600 shrink-0">{seg.speaker}:</span>
              )}
              <span>{seg.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}