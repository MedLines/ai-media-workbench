import Link from 'next/link'
import { listMediaProjects } from '@/db/queries/media-projects'
import { formatTime } from '@/lib/workbench/format-time'

export default async function ProjectsPage() {
  const projects = await listMediaProjects()

  return (
    <div className="max-w-3xl mx-auto mt-12 px-4">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold">Projects</h1>
        <Link
          href="/projects/new"
          className="text-sm text-blue-600 hover:underline"
        >
          New project
        </Link>
      </div>

      {projects.length === 0 ? (
        <p className="text-sm text-gray-500">
          No projects yet. Create one to get started.
        </p>
      ) : (
        <ul className="space-y-3">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="block border rounded p-4 hover:bg-gray-50"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">{project.title}</span>
                  <span className="text-xs text-gray-400">
                    {project.jobState.status === 'completed'
                      ? 'Completed'
                      : project.jobState.status === 'error'
                        ? 'Error'
                        : project.jobState.status === 'idle'
                          ? 'Idle'
                          : `${project.jobState.status} ${project.jobState.progress}%`}
                  </span>
                </div>
                {project.description && (
                  <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                    {project.description}
                  </p>
                )}
                <div className="flex gap-4 mt-2 text-xs text-gray-400">
                  {project.hasMedia && <span>Has media</span>}
                  <span>{project.transcriptCount} segments</span>
                  <span>{project.chapterCount} chapters</span>
                  {project.durationMs > 0 && (
                    <span>{formatTime(project.durationMs)}</span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}