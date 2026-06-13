import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { detectMediaKind } from '@/lib/workbench/detect-media-kind'
import { ProjectWorkbench } from '@/app/projects/[projectId]/project-workbench'
import { ButtonDialsProvider } from '@/app/projects/[projectId]/button-dials'

export default async function DemoPage() {
  const project = await getMediaProjectById('proj-demo-01')

  if (!project) {
    notFound()
  }

  const hasMediaWithTranscript =
    !!project.audioUrl && project.transcript.length > 0

  if (!hasMediaWithTranscript) {
    notFound()
  }

  const mediaKind = detectMediaKind(project.audioUrl)

  return (
    <ButtonDialsProvider>
      <div className="flex h-[calc(100dvh-3rem)] flex-col overflow-hidden bg-app-bg text-text-primary font-sans antialiased">
        <header className="flex h-12 shrink-0 select-none items-center justify-between border-b border-border bg-app-bg px-4 sm:px-6 xl:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-text-secondary hover:text-accent transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Home</span>
            </Link>

            <div className="h-3 w-[1px] bg-border" />

            <span className="text-sm font-semibold text-text-primary max-w-[320px] sm:max-w-[480px] truncate">
              {project.title}
            </span>
          </div>

          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-dim">
            Demo
          </span>
        </header>

        <main className="flex-1 min-h-0 flex flex-col bg-app-bg">
          <ProjectWorkbench
            projectId={project.id}
            segments={project.transcript}
            extractedItems={project.extractedItems}
            chapters={project.chapters}
            qaMessages={project.qaMessages}
            mediaSrc={`/projects/${project.id}/media`}
            mediaKind={mediaKind}
            initialJobState={project.jobState}
            runtimeMode={project.runtimeMode}
            initialLatestExtractedItemCreatedAt={project.latestExtractedItemCreatedAt?.toISOString() ?? null}
            initialLatestChapterCreatedAt={project.latestChapterCreatedAt?.toISOString() ?? null}
            waveform={project.waveform}
            readOnly
          />
        </main>
      </div>
    </ButtonDialsProvider>
  )
}
