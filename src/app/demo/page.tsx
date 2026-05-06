'use client'

import { useState } from 'react'
import { sampleProject } from '@/data/sample-project'
import { MediaHeader } from '@/components/workbench/media-header'
import { TranscriptViewer } from '@/components/workbench/transcript-viewer'
import { QaPanel } from '@/components/workbench/qa-panel'
import type { SourceRange } from '@/lib/workbench/types'

export default function DemoPage() {
  const project = sampleProject
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | undefined>(undefined)

  const handleSelectRange = (range: SourceRange) => {
    setSelectedSegmentId(range.segmentId)
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <MediaHeader project={project} />
      <div className="mt-8">
        <TranscriptViewer
          segments={project.transcript}
          selectedSegmentId={selectedSegmentId}
          onSelectSegment={setSelectedSegmentId}
        />
      </div>
      <div className="mt-10">
        <QaPanel
          messages={project.qaMessages}
          onSelectRange={handleSelectRange}
        />
      </div>
    </div>
  )
}