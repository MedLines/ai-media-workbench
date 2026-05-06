'use client'

import { useState, useCallback } from 'react'
import { sampleProject } from '@/data/sample-project'
import { MediaHeader } from '@/components/workbench/media-header'
import { TranscriptViewer } from '@/components/workbench/transcript-viewer'
import { QaPanel } from '@/components/workbench/qa-panel'
import { MediaPlayer } from '@/components/workbench/media-player'
import { UploadSimulator } from '@/components/workbench/upload-simulator'
import type { SourceRange } from '@/lib/workbench/types'

export default function DemoPage() {
  const project = sampleProject
  const [ready, setReady] = useState(false)
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | undefined>(undefined)
  const [seekToMs, setSeekToMs] = useState<number>(0)
  const [seekCount, setSeekCount] = useState(0)

  const seekTo = (ms: number) => {
    setSeekToMs(ms)
    setSeekCount((c) => c + 1)
  }

  const handleSelectRange = (range: SourceRange) => {
    setSelectedSegmentId(range.segmentId)
    seekTo(range.startMs)
  }

  const handleSelectSegment = (segmentId: string) => {
    setSelectedSegmentId(segmentId)
    const segment = project.transcript.find((s) => s.id === segmentId)
    if (segment) seekTo(segment.startMs)
  }

  const handleReady = useCallback(() => {
    setReady(true)
  }, [])

  if (!ready) {
    return <UploadSimulator onComplete={handleReady} />
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <MediaHeader project={project} />
      <div className="mt-6">
        <MediaPlayer
          audioUrl={project.audioUrl}
          videoUrl={project.videoUrl}
          seekToMs={seekToMs}
          seekCount={seekCount}
        />
      </div>
      <div className="mt-8">
        <TranscriptViewer
          segments={project.transcript}
          selectedSegmentId={selectedSegmentId}
          onSelectSegment={handleSelectSegment}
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