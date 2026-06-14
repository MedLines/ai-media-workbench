import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { detectMediaKind } from '@/lib/workbench/detect-media-kind'
import { ProjectWorkbench } from '@/app/projects/[projectId]/project-workbench'
import { ButtonDialsProvider } from '@/app/projects/[projectId]/button-dials'

export const metadata = {
  title: 'Demo Workbench',
  description: 'Explore AI-Media Workbench with seeded sample media and source-linked Q&A.',
}

function DemoSetupNotice({ incomplete = false }: { incomplete?: boolean }) {
  return (
    <div className="flex min-h-[calc(100dvh-3rem)] flex-col bg-app-bg text-text-primary font-sans antialiased">
      <header className="flex h-12 shrink-0 select-none items-center border-b border-border bg-app-bg px-4 sm:px-6 xl:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-semibold text-text-secondary hover:text-accent transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Home</span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-lg rounded-card border border-border bg-surface p-8 space-y-6">
          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-text-primary">
              {incomplete ? 'Demo data is incomplete' : 'Demo data is not seeded yet'}
            </h1>
            <p className="text-sm leading-relaxed text-text-secondary">
              {incomplete
                ? 'The demo project exists but is missing media or transcript data. Reseed to restore the sample workbench.'
                : 'The /demo route loads a seeded sample project from your local database. Run the seed command below, then reload this page.'}
            </p>
          </div>

          <div className="rounded-card border border-border bg-app-bg px-4 py-3">
            <code className="text-sm font-mono text-text-primary">pnpm db:seed</code>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-control bg-text-primary px-6 text-sm font-medium text-app-bg transition-colors hover:bg-text-secondary"
            >
              Home
            </Link>
            <Link
              href="/projects"
              className="inline-flex h-10 items-center justify-center rounded-control border border-border bg-surface-raised px-6 text-sm font-medium text-text-secondary transition-colors hover:border-accent hover:text-accent"
            >
              View projects
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

export default async function DemoPage() {
  const project = await getMediaProjectById('proj-demo-01')

  if (!project) {
    return <DemoSetupNotice />
  }

  const hasMediaWithTranscript =
    !!project.audioUrl && project.transcript.length > 0

  if (!hasMediaWithTranscript) {
    return <DemoSetupNotice incomplete />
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
