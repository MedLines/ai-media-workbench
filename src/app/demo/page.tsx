import { notFound } from 'next/navigation'
import { getMediaProjectById } from '@/db/queries/media-projects'
import { DemoWorkbenchClient } from './demo-workbench-client'

export default async function DemoPage() {
  const project = await getMediaProjectById('proj-demo-01')

  if (!project) {
    notFound()
  }

  return <DemoWorkbenchClient project={project} />
}