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
    <div className="bg-[#353638] px-4 py-6 text-[#f4f4f4] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-balance text-xl font-semibold text-[#f5f5f5] sm:text-2xl">{project.title}</h1>
            {project.description && (
              <p className="mt-1 max-w-3xl text-pretty text-sm text-[#a5a5a5]">{project.description}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="inline-flex h-8 items-center rounded-[16px] border border-[#1f6f42]/70 bg-[#07150d] px-3 text-[11px] font-medium text-[#34d06c]">
                {project.jobState.status === 'completed' ? 'Completed' : project.jobState.status}
              </span>
              <span className="inline-flex h-8 items-center rounded-[16px] border border-[#313335] bg-[#151515] px-3 text-[11px] font-medium text-[#c5c5c5]">{project.transcript.length} segments</span>
              <span className="inline-flex h-8 items-center rounded-[16px] border border-[#313335] bg-[#151515] px-3 text-[11px] font-medium text-[#c5c5c5]">{project.chapters.length} chapters</span>
              <span className="inline-flex h-8 items-center rounded-[16px] border border-[#313335] bg-[#151515] px-3 text-[11px] font-medium text-[#c5c5c5]">{project.extractedItems.length} items</span>
              <span className="inline-flex h-8 items-center rounded-[16px] border border-[#313335] bg-[#151515] px-3 text-[11px] font-medium text-[#c5c5c5]">{project.qaMessages.length} Q&A</span>
            </div>
          </div>
          <Link
            href="/projects/new"
            className="inline-flex h-8 items-center justify-center rounded-full border border-[#303236] bg-[#171717] px-4 text-sm font-medium text-[#d8d8d8] transition-[border-color,color] duration-150 hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96]"
          >
            New project
          </Link>
        </div>

        {project.hasStaleContent && (
          <div className="mb-6 flex flex-col gap-3 rounded-[18px] border border-[#7c5a1e] bg-[#5b4c39] px-4 py-4 text-sm text-amber-100 sm:flex-row sm:items-center sm:justify-between sm:px-[18px]">
            <div>
              <p className="font-medium text-amber-400">Generated content may be outdated.</p>
              <p className="text-pretty text-[#f4cf72]">
                Transcript edits happened after some items, chapters, or answers were generated. Regenerate outputs for best accuracy.
              </p>
            </div>
            {hasMediaWithTranscript && (
              <a
                href="#project-transcript-panel"
                className="inline-flex h-10 items-center justify-center rounded-full border border-[#303236] bg-[#171717] px-4 text-sm font-medium text-[#d8d8d8] transition-[border-color,color] duration-150 hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96]"
              >
                Review changes
              </a>
            )}
          </div>
        )}

        <div className={`grid grid-cols-1 gap-6 ${hasMediaWithTranscript ? '' : 'xl:grid-cols-[minmax(0,1fr)_300px]'}`}>
          {hasMediaWithTranscript ? (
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
              projectTitle={project.title}
              initialLatestExtractedItemCreatedAt={project.latestExtractedItemCreatedAt?.toISOString() ?? null}
              initialLatestChapterCreatedAt={project.latestChapterCreatedAt?.toISOString() ?? null}
              waveform={project.waveform}
            />
          ) : (
            <>
              <div className="min-w-0 space-y-4">
                {project.audioUrl && (
                  <section className="overflow-hidden rounded-xl border border-white/10 bg-black">
                    {mediaKind === 'video' ? (
                      <video controls src={`/projects/${project.id}/media`} className="w-full aspect-video" />
                    ) : (
                      <div className="bg-zinc-900 p-4">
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
              </div>

              <aside className="xl:sticky xl:top-20 xl:self-start">
                <div className="space-y-6 rounded-[24px] border border-[#2f3032] bg-[#000000] p-4 shadow-[0_0_0_1px_rgba(0,0,0,0.65)]">
                  <section className="space-y-3">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#707070]">Processing</h2>
                    <ProjectProcessingPanel
                      projectId={project.id}
                      initialJobState={project.jobState}
                      runtimeMode={project.runtimeMode}
                    />
                  </section>

                  {project.transcript.length > 0 && (
                    <section className="space-y-3 border-t border-[#202020] pt-4">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-[#707070]">Generate</h2>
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
                    <section className="space-y-3 border-t border-white/5 pt-4">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-[#707070]">Export</h2>
                      <div className="flex flex-col gap-2">
                        {project.transcript.length > 0 && (
                          <>
                            <a
                              href={`/projects/${project.id}/transcript?format=txt`}
                              className="rounded-full border border-[#303236] bg-[#151515] px-3 py-2 text-center text-sm text-[#cfcfcf] transition hover:border-[#ff6a1a] hover:text-[#ff6a1a]"
                            >
                              Transcript (.txt)
                            </a>
                            <a
                              href={`/projects/${project.id}/transcript?format=md`}
                              className="rounded-full border border-[#303236] bg-[#151515] px-3 py-2 text-center text-sm text-[#cfcfcf] transition hover:border-[#ff6a1a] hover:text-[#ff6a1a]"
                            >
                              Transcript (.md)
                            </a>
                          </>
                        )}
                        <a
                          href={`/projects/${project.id}/report`}
                          className="rounded-full border border-[#303236] bg-[#151515] px-3 py-2 text-center text-sm text-[#cfcfcf] transition hover:border-[#ff6a1a] hover:text-[#ff6a1a]"
                        >
                          Full Report (.md)
                        </a>
                      </div>
                    </section>
                  )}

                  <section className="space-y-3 border-t border-[#202020] pt-4">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-red-500">Danger Zone</h2>
                    <DeleteProjectButton projectId={project.id} projectTitle={project.title} />
                  </section>
                </div>
              </aside>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
