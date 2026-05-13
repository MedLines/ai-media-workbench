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
    <div className="mx-auto max-w-6xl mt-6 px-4">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">{project.title}</h1>
          {project.description && (
            <p className="text-sm text-gray-600 mt-1">{project.description}</p>
          )}
        </div>
        <Link
          href="/projects/new"
          className="text-sm text-blue-600 hover:underline"
        >
          New project
        </Link>
      </div>

      {project.hasStaleContent && (
        <div className="border border-amber-300 bg-amber-50 rounded p-3 text-sm text-amber-800">
          Transcript was edited after some generated content was created. Regenerate outputs for best accuracy.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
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
                <div>
                  <h2 className="text-sm font-medium mb-2">Media</h2>
                  {mediaKind === 'video' ? (
                    <video controls src={`/projects/${project.id}/media`} className="w-full" />
                  ) : (
                    <audio controls src={`/projects/${project.id}/media`} className="w-full" />
                  )}
                </div>
              )}
              {project.transcript.length > 0 ? (
                <p className="text-sm text-gray-500 italic">
                  Transcript exists but no media available for playback.
                </p>
              ) : (
                <p className="text-sm text-gray-500 italic">
                  No transcript yet. Start processing to generate one.
                </p>
              )}
            </>
          )}
        </div>

        <aside className="space-y-4">
          <div>
            <h2 className="text-sm font-medium mb-2">Processing</h2>
            <ProjectProcessingPanel
              projectId={project.id}
              initialJobState={project.jobState}
              runtimeMode={project.runtimeMode}
            />
          </div>

          <div className="border rounded p-4 space-y-2 text-sm">
            <h2 className="font-medium">Project</h2>
            <div className="flex justify-between">
              <span className="text-gray-500">Transcript segments</span>
              <span>{project.transcript.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Extracted items</span>
              <span>{project.extractedItems.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Q&A messages</span>
              <span>{project.qaMessages.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Chapters</span>
              <span>{project.chapters.length}</span>
            </div>
          </div>

          {project.transcript.length > 0 && (
            <div className="border rounded p-4 space-y-2">
              <h2 className="text-sm font-medium">Generate</h2>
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
            </div>
          )}

          {(project.transcript.length > 0 ||
            project.chapters.length > 0 ||
            project.extractedItems.length > 0 ||
            project.qaMessages.length > 0) && (
            <div className="border rounded p-4 space-y-2">
              <h2 className="text-sm font-medium">Export</h2>
              <div className="flex flex-wrap gap-2">
                {project.transcript.length > 0 && (
                  <>
                    <a
                      href={`/projects/${project.id}/transcript?format=txt`}
                      className="text-sm border rounded px-3 py-1.5 text-blue-600 hover:bg-blue-50"
                    >
                      Transcript .txt
                    </a>
                    <a
                      href={`/projects/${project.id}/transcript?format=md`}
                      className="text-sm border rounded px-3 py-1.5 text-blue-600 hover:bg-blue-50"
                    >
                      Transcript .md
                    </a>
                  </>
                )}
                <a
                  href={`/projects/${project.id}/report`}
                  className="text-sm border rounded px-3 py-1.5 text-blue-600 hover:bg-blue-50"
                >
                  Report .md
                </a>
              </div>
            </div>
          )}

          <div className="border border-red-200 rounded p-4 space-y-2">
            <h2 className="text-sm font-medium text-red-700">Danger zone</h2>
            <DeleteProjectButton projectId={project.id} projectTitle={project.title} />
          </div>
        </aside>
      </div>
    </div>
  )
}