import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { detectMediaKind } from '@/lib/workbench/detect-media-kind'
import { ProjectProcessingPanel } from './project-processing-panel'
import { ProjectWorkbench } from './project-workbench'
import { DeleteProjectButton } from './delete-project-button'
import { GenerateExtractedItemsButton } from './generate-extracted-items-button'
import { GenerateChaptersButton } from './generate-chapters-button'
import { StaleContentBanner } from './stale-content-banner'
import { ExportDropdown } from './export-dropdown'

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
    <div className="h-[calc(100vh-48px)] overflow-hidden bg-[#0A0A0A] text-[#f4f4f4] flex flex-col font-sans antialiased">
      {/* Premium V7 Navigation Bar (A8BNza style, height 48px) */}
      <header className="h-12 border-b border-[#222222] bg-[#0A0A0A] flex items-center justify-between pl-[32px] pr-[32px] pt-[0px] pb-[0px] shrink-0 select-none">
        <div className="flex items-center gap-3">
          <Link
            href="/projects"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#a5a5a5] hover:text-[#ff6a1a] transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Projects</span>
          </Link>
          
          <div className="h-3 w-[1px] bg-[#222222]" />
          
          <span className="text-sm font-semibold text-[#f5f5f5] max-w-[320px] sm:max-w-[480px] truncate">
            {project.title}
          </span>

          <ProjectProcessingPanel
            projectId={project.id}
            initialJobState={project.jobState}
            runtimeMode={project.runtimeMode}
            compact
            mode="status"
          />
        </div>

        <div className="flex items-center gap-3">
          <ProjectProcessingPanel
            projectId={project.id}
            initialJobState={project.jobState}
            runtimeMode={project.runtimeMode}
            compact
            mode="actions"
          />
          <ExportDropdown projectId={project.id} hasTranscript={project.transcript.length > 0} />
          <DeleteProjectButton projectId={project.id} projectTitle={project.title} compact />
        </div>
      </header>

      {/* Main Content Area */}
      {hasMediaWithTranscript ? (
        <main className="flex-1 min-h-0 flex flex-col bg-[#0A0A0A]">
          {project.hasStaleContent && (
            <div className="border-b border-[#222222]">
              <StaleContentBanner projectId={project.id} hasMediaWithTranscript={hasMediaWithTranscript} />
            </div>
          )}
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
          />
        </main>
      ) : (
        <main className="flex-1 overflow-y-auto bg-[#0A0A0A] px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl space-y-6">
            {project.hasStaleContent && (
              <StaleContentBanner projectId={project.id} hasMediaWithTranscript={hasMediaWithTranscript} />
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
              {/* Left Column: Media Player / Status */}
              <div className="space-y-4">
                {project.audioUrl && (
                  <section className="overflow-hidden rounded-2xl border border-[#222222] bg-[#0C0C0C] p-2">
                    {mediaKind === 'video' ? (
                      <video controls src={`/projects/${project.id}/media`} className="w-full aspect-video rounded-xl bg-black" />
                    ) : (
                      <div className="bg-[#121212] p-4 rounded-xl">
                        <audio controls src={`/projects/${project.id}/media`} className="w-full" />
                      </div>
                    )}
                  </section>
                )}
                
                {project.transcript.length > 0 ? (
                  <div className="rounded-2xl border border-[#222222] bg-[#0C0C0C] p-6 text-sm text-[#a5a5a5]">
                    Transcript exists but no media file is available for playback.
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-[#222222] bg-[#0C0C0C] p-10 text-center text-sm text-[#707070]">
                    No transcript yet. Start processing from the header to generate one.
                  </div>
                )}
              </div>

              {/* Right Column: Sidebar Controls */}
              <aside className="space-y-6">
                <div className="space-y-5 rounded-2xl border border-[#222222] bg-[#0C0C0C] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
                  {project.transcript.length > 0 ? (
                    <>
                      <section className="space-y-3">
                        <h2 className="text-[10px] font-bold uppercase tracking-wider text-[#707070]">Generate</h2>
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

                      <section className="space-y-3 border-t border-[#222222] pt-4">
                        <h2 className="text-[10px] font-bold uppercase tracking-wider text-[#ef4444]">Danger Zone</h2>
                        <DeleteProjectButton projectId={project.id} projectTitle={project.title} />
                      </section>
                    </>
                  ) : (
                    <section className="space-y-3">
                      <h2 className="text-[10px] font-bold uppercase tracking-wider text-[#ef4444]">Danger Zone</h2>
                      <DeleteProjectButton projectId={project.id} projectTitle={project.title} />
                    </section>
                  )}
                </div>
              </aside>
            </div>
          </div>
        </main>
      )}
    </div>
  )
}
