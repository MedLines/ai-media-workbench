import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { detectMediaKind } from '@/lib/workbench/detect-media-kind'
import { ProjectProcessingPanel } from './project-processing-panel'
import { ProjectWorkbench } from './project-workbench'
import { DeleteProjectButton } from './delete-project-button'
import { GenerateExtractedItemsButton } from './generate-extracted-items-button'
import { GenerateChaptersButton } from './generate-chapters-button'

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const project = await getMediaProjectById(projectId)

  if (!project) {
    notFound()
  }

  const hasMediaWithTranscript =
    !!project.audioUrl && project.transcript.length > 0

  const mediaKind = detectMediaKind(project.audioUrl)

  return (
    <div className="mx-auto mt-6 max-w-6xl px-4 pb-10 text-zinc-50">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-50">{project.title}</h1>
          {project.description && (
            <p className="mt-1 max-w-3xl text-sm text-zinc-400">{project.description}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-zinc-500">
            <span>{project.transcript.length} segments</span>
            <span>{project.extractedItems.length} items</span>
            <span>{project.chapters.length} chapters</span>
            <span>{project.qaMessages.length} Q&A</span>
          </div>
        </div>
        <Link
          href="/projects/new"
          className="rounded-md border border-white/10 bg-zinc-900 px-3 py-1.5 text-sm font-medium text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50"
        >
          New project
        </Link>
      </div>

      {project.hasStaleContent && (
        <div className="mb-6 rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-200">
          <p className="font-medium text-amber-400">Generated content may be outdated.</p>
          <p className="mt-1">
            Transcript edits happened after some items, chapters, or answers were generated. Regenerate outputs for best accuracy.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          {hasMediaWithTranscript ? (
            <ProjectWorkbench
              projectId={project.id}
              segments={project.transcript}
              extractedItems={project.extractedItems}
              chapters={project.chapters}
              qaMessages={project.qaMessages}
              mediaSrc={`/projects/${project.id}/media`}
              mediaKind={mediaKind}
            />
          ) : (
            <>
              {project.audioUrl && (
                <section className="overflow-hidden rounded-xl border border-white/10 bg-black">
                  {mediaKind === 'video' ? (
                    <video controls src={`/projects/${project.id}/media`} className="w-full aspect-video" />
                  ) : (
                    <div className="p-4 bg-zinc-900">
                      <audio controls src={`/projects/${project.id}/media`} className="w-full" />
                    </div>
                  )}
                </section>
              )}
              {project.transcript.length > 0 ? (
                <div className="mt-6 rounded-md border border-white/10 bg-zinc-900/50 p-4 text-sm text-zinc-400">
                  Transcript exists but no media file is available for playback.
                </div>
              ) : (
                <div className="mt-6 rounded-xl border border-dashed border-white/10 bg-zinc-900/30 p-8 text-center text-sm text-zinc-500">
                  No transcript yet. Start processing from the sidebar to generate one.
                </div>
              )}
            </>
          )}
        </div>

        <aside className="lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-lg border border-white/10 bg-zinc-900/50 p-4 space-y-6">
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Processing</h2>
              <ProjectProcessingPanel
                projectId={project.id}
                initialJobState={project.jobState}
                runtimeMode={project.runtimeMode}
              />
            </section>

          {project.transcript.length > 0 && (
            <section className="space-y-3 pt-4 border-t border-white/5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Generate</h2>
              <div className="space-y-2">
                <GenerateExtractedItemsButton
                  projectId={project.id}
                  initialCount={project.extractedItems.length}
                  initialLatestCreatedAt={project.latestExtractedItemCreatedAt?.toISOString() ?? null}
                />
                <GenerateChaptersButton
                  projectId={project.id}
                  initialCount={project.chapters.length}
                  initialLatestCreatedAt={project.latestChapterCreatedAt?.toISOString() ?? null}
                />
              </div>
            </section>
          )}

          {(project.transcript.length > 0 ||
            project.chapters.length > 0 ||
            project.extractedItems.length > 0 ||
            project.qaMessages.length > 0) && (
            <section className="space-y-3 pt-4 border-t border-white/5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Export</h2>
              <div className="flex flex-col gap-2">
                {project.transcript.length > 0 && (
                  <>
                    <a
                      href={`/projects/${project.id}/transcript?format=txt`}
                      className="rounded-md border border-white/10 bg-zinc-900/50 px-3 py-2 text-sm text-zinc-300 text-center hover:bg-zinc-800 hover:text-zinc-50"
                    >
                      Transcript (.txt)
                    </a>
                    <a
                      href={`/projects/${project.id}/transcript?format=md`}
                      className="rounded-md border border-white/10 bg-zinc-900/50 px-3 py-2 text-sm text-zinc-300 text-center hover:bg-zinc-800 hover:text-zinc-50"
                    >
                      Transcript (.md)
                    </a>
                  </>
                )}
                <a
                  href={`/projects/${project.id}/report`}
                  className="rounded-md border border-white/10 bg-zinc-900/50 px-3 py-2 text-sm text-zinc-300 text-center hover:bg-zinc-800 hover:text-zinc-50"
                >
                  Full Report (.md)
                </a>
              </div>
            </section>
          )}

            <section className="space-y-3 pt-4 border-t border-white/5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-red-500">Danger Zone</h2>
              <DeleteProjectButton projectId={project.id} projectTitle={project.title} />
            </section>
          </div>
        </aside>
      </div>
    </div>
  )
}
