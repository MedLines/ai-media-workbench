import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { formatTime } from '@/lib/workbench/format-time'
import { ProjectProcessingPanel } from './project-processing-panel'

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

  return (
    <div className="max-w-2xl mx-auto mt-12 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{project.title}</h1>
        <Link
          href="/projects/new"
          className="text-sm text-blue-600 hover:underline"
        >
          New project
        </Link>
      </div>

      {project.description && (
        <p className="text-sm text-gray-600">{project.description}</p>
      )}

      <ProjectProcessingPanel
        projectId={project.id}
        initialJobState={project.jobState}
        runtimeMode={project.runtimeMode}
      />

      {project.audioUrl && (
        <div>
          <h2 className="text-sm font-medium mb-2">Media</h2>
          <audio controls src={`/projects/${project.id}/media`} className="w-full" />
        </div>
      )}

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

      {project.transcript.length > 0 ? (
        <div className="border rounded p-4 space-y-2">
          <h2 className="text-sm font-medium">Transcript</h2>
          <ol className="space-y-1 text-sm">
            {project.transcript.map((seg) => (
              <li key={seg.id} className="flex gap-2">
                <span className="text-gray-400 tabular-nums shrink-0">
                  {formatTime(seg.startMs)}
                </span>
                {seg.speaker && (
                  <span className="text-blue-600 shrink-0">{seg.speaker}:</span>
                )}
                <span>{seg.text}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="text-sm text-gray-500 italic">
          No transcript yet. Transcription pipeline is not implemented yet.
        </p>
      )}
    </div>
  )
}