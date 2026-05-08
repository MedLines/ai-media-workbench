import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { ProjectProcessingPanel } from './project-processing-panel'
import { ProjectMediaTranscript } from './project-media-transcript'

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
    </div>
  )
}