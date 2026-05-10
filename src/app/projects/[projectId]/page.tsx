import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { ProjectProcessingPanel } from './project-processing-panel'
import { ProjectMediaTranscript } from './project-media-transcript'
import { DeleteProjectButton } from './delete-project-button'
import { GenerateExtractedItemsButton } from './generate-extracted-items-button'
import { formatTime } from '@/lib/workbench/format-time'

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

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
        <div className="min-w-0 space-y-4">
          {hasMediaWithTranscript ? (
            <ProjectMediaTranscript
              projectId={project.id}
              segments={project.transcript}
              mediaSrc={`/projects/${project.id}/media`}
            />
          ) : (
            <>
              {project.audioUrl && (
                <div>
                  <h2 className="text-sm font-medium mb-2">Media</h2>
                  <audio
                    controls
                    src={`/projects/${project.id}/media`}
                    className="w-full"
                  />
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

          {project.extractedItems.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-medium">Extracted items</h2>
              {project.extractedItems.map((item) => (
                <div key={item.id} className="border rounded p-3 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="bg-gray-100 text-gray-600 text-xs font-medium px-1.5 py-0.5 rounded">
                      {item.type}
                    </span>
                    <span className="text-xs tabular-nums text-gray-400">
                      {formatTime(item.timestamp)}
                    </span>
                  </div>
                  <h3 className="text-sm font-medium">{item.title}</h3>
                  <p className="text-sm text-gray-600">{item.content}</p>
                  {item.citations.ranges.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {item.citations.ranges.map((range, rangeIndex) => (
                        <span
                          key={`${range.segmentId}-${rangeIndex}`}
                          className="text-xs bg-gray-50 text-gray-500 px-1.5 py-0.5 rounded"
                        >
                          {formatTime(range.startMs)} – {formatTime(range.endMs)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <ProjectProcessingPanel
            projectId={project.id}
            initialJobState={project.jobState}
            runtimeMode={project.runtimeMode}
          />

          <div className="border rounded p-4 space-y-2 text-sm">
            <h2 className="font-medium mb-2">Content counts</h2>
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
              <h2 className="font-medium text-sm">Download transcript</h2>
              <div className="flex gap-2">
                <a
                  href={`/projects/${project.id}/transcript?format=txt`}
                  className="text-sm border rounded px-3 py-1.5 text-blue-600 hover:bg-blue-50"
                >
                  .txt
                </a>
                <a
                  href={`/projects/${project.id}/transcript?format=md`}
                  className="text-sm border rounded px-3 py-1.5 text-blue-600 hover:bg-blue-50"
                >
                  .md
                </a>
              </div>
            </div>
          )}

          {project.transcript.length > 0 && (
            <GenerateExtractedItemsButton projectId={project.id} />
          )}

          <DeleteProjectButton projectId={project.id} projectTitle={project.title} />
        </aside>
      </div>
    </div>
  )
}