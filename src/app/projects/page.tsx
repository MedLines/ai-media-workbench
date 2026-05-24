import Link from 'next/link'
import { listMediaProjects } from '@/db/queries/media-projects'
import { formatTime } from '@/lib/workbench/format-time'

export default async function ProjectsPage() {
  const projects = await listMediaProjects()

  return (
    <div className="mx-auto mt-8 max-w-5xl px-4 pb-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary">Projects</h1>
          <p className="text-sm text-text-secondary mt-1">Manage your uploaded media and generated outputs.</p>
        </div>
        <Link
          href="/projects/new"
          className="rounded-control border border-border bg-surface-raised px-4 py-2 text-sm font-medium text-text-secondary hover:border-accent hover:text-accent transition-colors"
        >
          New project
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-card border border-dashed border-border bg-surface p-12 text-center">
          <p className="text-sm text-text-dim">
            No projects yet. Create one to get started.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="group block rounded-card border border-border bg-surface p-5 transition-colors hover:bg-surface-hover"
              >
                <div className="flex items-start justify-between gap-4 mb-2">
                  <span className="font-semibold text-text-primary group-hover:text-accent line-clamp-1 transition-colors">{project.title}</span>
                  <span className="shrink-0 rounded-badge bg-surface-raised px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-text-dim border border-border">
                    {project.jobState.status === 'completed'
                      ? 'Completed'
                      : project.jobState.status === 'error'
                        ? 'Error'
                        : project.jobState.status === 'idle'
                          ? 'Ready'
                          : `${project.jobState.status} ${project.jobState.progress}%`}
                  </span>
                </div>
                
                {project.description ? (
                  <p className="text-sm text-text-secondary line-clamp-2 h-10 mb-4">
                    {project.description}
                  </p>
                ) : (
                  <div className="h-10 mb-4"></div>
                )}
                
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-text-dim">
                  {project.hasMedia && <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-status-success opacity-80"></span>Media</span>}
                  <span>{project.transcriptCount} segments</span>
                  <span>{project.chapterCount} chapters</span>
                  {project.durationMs > 0 && (
                    <span className="ml-auto tabular-nums">{formatTime(project.durationMs)}</span>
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