'use client'

import { useState, useCallback } from 'react'
import { sampleProject } from '@/data/sample-project'
import { MediaHeader } from '@/components/workbench/media-header'
import { TranscriptViewer } from '@/components/workbench/transcript-viewer'
import { QaPanel } from '@/components/workbench/qa-panel'
import { MediaPlayer } from '@/components/workbench/media-player'
import { UploadSimulator } from '@/components/workbench/upload-simulator'
import { WorkbenchShell } from '@/components/workbench/workbench-shell'
import { ExtractedItemsPanel } from '@/components/workbench/extracted-items-panel'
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
    <WorkbenchShell
      header={<MediaHeader project={project} />}
      main={
        <>
          <MediaPlayer
            audioUrl={project.audioUrl}
            videoUrl={project.videoUrl}
            seekToMs={seekToMs}
            seekCount={seekCount}
          />
          <TranscriptViewer
            segments={project.transcript}
            selectedSegmentId={selectedSegmentId}
            onSelectSegment={handleSelectSegment}
          />
          <ExtractedItemsPanel
            items={project.extractedItems}
            onSelectRange={handleSelectRange}
          />
        </>
      }
      side={
        <QaPanel
          messages={project.qaMessages}
          onSelectRange={handleSelectRange}
        />
      }
    />
  )
}