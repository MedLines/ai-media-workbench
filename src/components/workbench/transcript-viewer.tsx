'use client'

import { useState } from 'react'
import type { TranscriptSegment } from '@/lib/workbench/types'
import { TranscriptSegmentRow } from './transcript-segment'

interface TranscriptViewerProps {
  segments: TranscriptSegment[]
  selectedSegmentId?: string
  onSelectSegment?: (segmentId: string) => void
}

export function TranscriptViewer({
  segments,
  selectedSegmentId,
  onSelectSegment,
}: TranscriptViewerProps) {
  const [internalSelected, setInternalSelected] = useState<string | undefined>(
    selectedSegmentId,
  )

  const selectedId = selectedSegmentId ?? internalSelected

  const handleSelect = (segmentId: string) => {
    setInternalSelected(segmentId)
    onSelectSegment?.(segmentId)
  }

  return (
    <div>
      <h2 className="text-lg font-medium text-zinc-800 dark:text-zinc-200">
        Transcript
      </h2>
      <ul className="mt-4 space-y-1">
        {segments.map((seg) => (
          <TranscriptSegmentRow
            key={seg.id}
            segment={seg}
            isSelected={seg.id === selectedId}
            onSelect={handleSelect}
          />
        ))}
      </ul>
    </div>
  )
}