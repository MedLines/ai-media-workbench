import Link from 'next/link'
import { listMediaProjects } from '@/db/queries/media-projects'
import { formatTime } from '@/lib/workbench/format-time'

export default async function ProjectsPage() {
  const projects = await listMediaProjects()

  return (
    <div className="mx-auto mt-8 max-w-5xl px-4 text-zinc-50 pb-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Projects</h1>
          <p className="text-sm text-zinc-400 mt-1">Manage your uploaded media and generated outputs.</p>
        </div>
        <Link
          href="/projects/new"
          className="rounded-md border border-white/10 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50"
        >
          New project
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-zinc-900/30 p-12 text-center">
          <p className="text-sm text-zinc-500">
            No projects yet. Create one to get started.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="group block rounded-xl border border-white/10 bg-zinc-900/50 p-5 transition-colors hover:bg-zinc-800/80"
              >
                <div className="flex items-start justify-between gap-4 mb-2">
                  <span className="font-semibold text-zinc-100 group-hover:text-zinc-50 line-clamp-1">{project.title}</span>
                  <span className="shrink-0 rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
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
                  <p className="text-sm text-zinc-400 line-clamp-2 h-10 mb-4">
                    {project.description}
                  </p>
                ) : (
                  <div className="h-10 mb-4"></div>
                )}
                
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-zinc-500">
                  {project.hasMedia && <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500/50"></span>Media</span>}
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