import { db } from '@/db/index'
import { mediaProjects } from '@/db/schema'
import { eq } from 'drizzle-orm'
import type { JobState, RuntimeMode, WaveformData } from '@/lib/workbench/types'

export interface CreateMediaProjectInput {
  id: string
  title: string
  description?: string
  mediaPath?: string
  videoPath?: string
  thumbnailPath?: string
  durationMs?: number
  runtimeMode: RuntimeMode
  jobState: JobState
}

export async function createMediaProject(input: CreateMediaProjectInput) {
  const [result] = await db.insert(mediaProjects).values({
    id: input.id,
    title: input.title,
    description: input.description ?? '',
    mediaPath: input.mediaPath ?? null,
    videoPath: input.videoPath ?? null,
    thumbnailPath: input.thumbnailPath ?? null,
    durationMs: input.durationMs ?? 0,
    runtimeMode: input.runtimeMode,
    jobState: JSON.stringify(input.jobState),
  }).returning()

  return result
}

export async function updateMediaProjectJobState(
  projectId: string,
  jobState: JobState,
) {
  const [result] = await db
    .update(mediaProjects)
    .set({
      jobState: JSON.stringify(jobState),
      updatedAt: new Date(),
    })
    .where(eq(mediaProjects.id, projectId))
    .returning()

  return result
}

export async function updateProjectWaveformData(
  projectId: string,
  waveform: WaveformData | null,
) {
  const [result] = await db
    .update(mediaProjects)
    .set({
      waveformPeaksJson: waveform ? JSON.stringify(waveform.peaks) : null,
      waveformDurationMs: waveform ? waveform.durationMs : null,
      updatedAt: new Date(),
    })
    .where(eq(mediaProjects.id, projectId))
    .returning()

  return result
}