import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getProjectStatusResponse } from '@/lib/server/get-project-status-response'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params

  const status = await getProjectStatusResponse(projectId)
  if (!status) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return NextResponse.json(status)
}
