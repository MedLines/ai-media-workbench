'use client'

import { useState, useMemo } from 'react'
import type { TranscriptSegment } from '@/lib/workbench/types'
import { TranscriptSegmentRow } from './transcript-segment'
import { TranscriptSearch } from './transcript-search'

interface TranscriptViewerProps {
  segments: TranscriptSegment[]
  selectedSegmentId?: string
  onSelectSegment?: (segmentId: string) => void
}

function segmentMatches(segment: TranscriptSegment, query: string): boolean {
  const q = query.toLowerCase()
  if (segment.text.toLowerCase().includes(q)) return true
  if (segment.speaker && segment.speaker.toLowerCase().includes(q)) return true
  return false
}

export function TranscriptViewer({
  segments,
  selectedSegmentId,
  onSelectSegment,
}: TranscriptViewerProps) {
  const [query, setQuery] = useState('')
  const [internalSelected, setInternalSelected] = useState<string | undefined>(
    selectedSegmentId,
  )

  const selectedId = selectedSegmentId ?? internalSelected

  const handleSelect = (segmentId: string) => {
    setInternalSelected(segmentId)
    onSelectSegment?.(segmentId)
  }

  const matchingIds = useMemo(() => {
    if (!query) return null
    return new Set(
      segments
        .filter((seg) => segmentMatches(seg, query))
        .map((seg) => seg.id),
    )
  }, [segments, query])

  const matchCount = matchingIds ? matchingIds.size : segments.length

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-zinc-800 dark:text-zinc-200">
          Transcript
        </h2>
      </div>
      <div className="mt-3">
        <TranscriptSearch
          matchCount={matchCount}
          totalCount={segments.length}
          onQueryChange={setQuery}
        />
      </div>
      <ul className="mt-3 space-y-1">
        {segments.map((seg) => (
          <TranscriptSegmentRow
            key={seg.id}
            segment={seg}
            isSelected={seg.id === selectedId}
            isMatch={matchingIds ? matchingIds.has(seg.id) : true}
            onSelect={handleSelect}
          />
        ))}
      </ul>
    </div>
  )
}