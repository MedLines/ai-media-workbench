import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getProjectContentSnapshot } from '@/db/queries/get-project-content-snapshot'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params
  const snapshot = await getProjectContentSnapshot(projectId)

  if (!snapshot) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return NextResponse.json(snapshot)
}
