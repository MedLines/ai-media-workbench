import { notFound } from 'next/navigation'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { sampleProject } from '@/data/sample-project'
import { DemoWorkbenchClient } from './demo-workbench-client'

export default async function DemoPage() {
  const project = await getMediaProjectById('proj-demo-01')

  if (!project) {
    notFound()
  }

  const fullProject = {
    ...project,
    videoUrl: sampleProject.videoUrl,
    thumbnailUrl: sampleProject.thumbnailUrl,
    qaMessages: sampleProject.qaMessages,
    extractedItems: sampleProject.extractedItems,
    chapters: sampleProject.chapters,
  }

  return <DemoWorkbenchClient project={fullProject} />
}