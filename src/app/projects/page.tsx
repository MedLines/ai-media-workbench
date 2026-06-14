import { listMediaProjects } from '@/db/queries/media-projects'
import { ProjectList } from './project-list'

export default async function ProjectsPage() {
  const projects = await listMediaProjects()

  return (
    <div className="w-full px-8 pb-10 pt-8">
      <ProjectList initialProjects={projects.map(p => ({
        id: p.id,
        title: p.title,
        description: p.description,
        durationMs: p.durationMs,
        hasMedia: p.hasMedia,
        transcriptCount: p.transcriptCount,
        chapterCount: p.chapterCount,
        jobState: p.jobState
      }))} />
    </div>
  )
}
