import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { detectMediaKind } from '@/lib/workbench/detect-media-kind'
import { ProjectProcessingPanel } from './project-processing-panel'
import { ProviderConfigStatus } from './provider-config-status'
import { ProjectWorkbench } from './project-workbench'
import { DeleteProjectButton } from './delete-project-button'
import { StaleContentBanner } from './stale-content-banner'
import { HeaderButtons, SidebarButtons } from './header-buttons'
import { ButtonDialsProvider } from './button-dials'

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
    <ButtonDialsProvider>
    <div className="flex h-[calc(100dvh-3rem)] flex-col overflow-hidden bg-app-bg text-text-primary font-sans antialiased">
      {/* Premium V7 Navigation Bar (A8BNza style, height 48px) */}
      <header className="flex h-12 shrink-0 select-none items-center justify-between border-b border-border bg-app-bg px-4 sm:px-6 xl:px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/projects"
            className="inline-flex items-center gap-1 text-xs font-semibold text-text-secondary hover:text-accent transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Projects</span>
          </Link>
          
          <div className="h-3 w-[1px] bg-border" />
          
          <span className="text-sm font-semibold text-text-primary max-w-[320px] sm:max-w-[480px] truncate">
            {project.title}
          </span>

        </div>

        <div className="flex items-center gap-3">
          <HeaderButtons
            projectId={project.id}
            projectTitle={project.title}
            hasTranscript={project.transcript.length > 0}
            jobState={project.jobState}
            runtimeMode={project.runtimeMode}
          />
        </div>
      </header>

      {/* Main Content Area */}
      {hasMediaWithTranscript ? (
        <main className="flex-1 min-h-0 flex flex-col bg-app-bg">
          {project.hasStaleContent && (
            <div className="border-b border-border">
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
        <main className="flex-1 overflow-y-auto bg-app-bg px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl space-y-6">
            {project.hasStaleContent && (
              <StaleContentBanner projectId={project.id} hasMediaWithTranscript={hasMediaWithTranscript} />
            )}

            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[1fr_340px]">
              {/* Left Column: Media Player / Status */}
              <div className="flex h-full min-h-0 flex-col gap-4">
                {project.audioUrl && (
                  <section className="shrink-0 overflow-hidden rounded-[14px] border border-border bg-surface p-2">
                    {mediaKind === 'video' ? (
                      <video controls src={`/projects/${project.id}/media`} className="w-full aspect-video rounded-[12px] bg-black" />
                    ) : (
                      <div className="bg-surface-raised p-4 rounded-panel">
                        <audio controls src={`/projects/${project.id}/media`} className="w-full" />
                      </div>
                    )}
                  </section>
                )}
                
                {project.transcript.length > 0 ? (
                  <div className="flex flex-1 items-center rounded-card border border-border bg-surface p-6 text-sm text-text-secondary">
                    Transcript exists but no media file is available for playback.
                  </div>
                ) : (
                  <div className="flex flex-1 items-center justify-center rounded-[14px] border border-dashed border-border bg-surface p-10 text-center text-sm text-text-dim">
                    No transcript yet. Start processing from the panel to generate one.
                  </div>
                )}
              </div>

              {/* Right Column: Sidebar Controls */}
              <aside className="h-full min-h-0">
                <div className="flex h-full flex-col justify-between space-y-5 rounded-[14px] border border-border bg-surface p-5 shadow-panel">
                  {project.transcript.length > 0 ? (
                    <>
                      {project.runtimeMode === 'local' && <ProviderConfigStatus />}
                      <section className="space-y-3">
                        <h2 className="text-[10px] font-bold uppercase tracking-wider text-text-dim">Generate</h2>
<div className="space-y-2">
                          <SidebarButtons
                            projectId={project.id}
                            extractedItemCount={project.extractedItems.length}
                            latestExtractedItemCreatedAt={project.latestExtractedItemCreatedAt?.toISOString() ?? null}
                            chapterCount={project.chapters.length}
                            latestChapterCreatedAt={project.latestChapterCreatedAt?.toISOString() ?? null}
                          />
                        </div>
                      </section>

                      <section className="space-y-3 border-t border-border pt-4">
                        <h2 className="text-[10px] font-bold uppercase tracking-wider text-[#ef4444]">Danger Zone</h2>
                        <DeleteProjectButton projectId={project.id} projectTitle={project.title} />
                      </section>
                    </>
                  ) : (
                    <>
                      <section className="space-y-3">
                        <h2 className="text-[10px] font-bold uppercase tracking-wider text-text-dim">Processing</h2>
                        {project.runtimeMode === 'local' && <ProviderConfigStatus />}
                        <ProjectProcessingPanel
                          projectId={project.id}
                          initialJobState={project.jobState}
                          runtimeMode={project.runtimeMode}
                        />
                      </section>
                      <section className="space-y-3 border-t border-border pt-4">
                        <h2 className="text-[10px] font-bold uppercase tracking-wider text-[#ef4444]">Danger Zone</h2>
                        <DeleteProjectButton projectId={project.id} projectTitle={project.title} />
                      </section>
                    </>
                  )}
                </div>
              </aside>
            </div>
          </div>
        </main>
      )}
    </div>
    </ButtonDialsProvider>
  )
}
