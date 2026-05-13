import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getProjectStatus } from '@/db/queries/media-projects'
import { getRunningContentJobs } from '@/lib/server/content-job-runner'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params

  const status = await getProjectStatus(projectId)
  if (!status) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return NextResponse.json({
    ...status,
    runningContentJobs: getRunningContentJobs(projectId),
  })
}