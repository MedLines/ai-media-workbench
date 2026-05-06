import { sampleProject } from '@/data/sample-project'
import { MediaHeader } from '@/components/workbench/media-header'
import { TranscriptViewer } from '@/components/workbench/transcript-viewer'

export default function DemoPage() {
  const project = sampleProject

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <MediaHeader project={project} />
      <div className="mt-8">
        <TranscriptViewer segments={project.transcript} />
      </div>
    </div>
  )
}