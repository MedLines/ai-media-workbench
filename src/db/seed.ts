import { db } from './index'
import { applyMigrations } from './migrate'
import { mediaProjects, transcriptSegments, extractedItems, qaMessages, chapters } from './schema'
import { eq } from 'drizzle-orm'
import fs from 'node:fs'
import path from 'node:path'
import { sampleProject } from '../data/sample-project'
import { generateWaveformPeaks } from '@/lib/server/generate-waveform-peaks'

applyMigrations()

const DEMO_SAMPLE_SRC = path.join(process.cwd(), 'public/How_a_Laser_Works.webm')

function ensureDemoMediaFile(relativeMediaPath: string) {
  const dest = path.join(process.cwd(), relativeMediaPath)
  fs.mkdirSync(path.dirname(dest), { recursive: true })

  if (!fs.existsSync(DEMO_SAMPLE_SRC)) {
    throw new Error(
      `Demo sample video missing at ${DEMO_SAMPLE_SRC}. Add public/How_a_Laser_Works.webm before seeding.`,
    )
  }

  fs.copyFileSync(DEMO_SAMPLE_SRC, dest)
}

async function seed() {
  const project = sampleProject

  if (project.audioUrl) {
    ensureDemoMediaFile(project.audioUrl)
  }

  let waveformPeaksJson: string | null = null
  let waveformDurationMs: number | null = null

  if (project.audioUrl) {
    const waveform = await generateWaveformPeaks(project.audioUrl)
    if (waveform) {
      waveformPeaksJson = JSON.stringify(waveform.peaks)
      waveformDurationMs = waveform.durationMs
      console.log(`Generated waveform (${waveform.peaks[0]?.length ?? 0} peaks, ${waveform.durationMs}ms)`)
    } else {
      console.warn('Waveform generation failed; demo will play without precomputed peaks.')
    }
  }

  await db
    .delete(chapters)
    .where(eq(chapters.projectId, project.id))
  await db
    .delete(qaMessages)
    .where(eq(qaMessages.projectId, project.id))
  await db
    .delete(extractedItems)
    .where(eq(extractedItems.projectId, project.id))
  await db
    .delete(transcriptSegments)
    .where(eq(transcriptSegments.projectId, project.id))
  await db.delete(mediaProjects).where(eq(mediaProjects.id, project.id))

  await db.insert(mediaProjects).values({
    id: project.id,
    title: project.title,
    description: project.description,
    mediaPath: project.audioUrl ?? null,
    videoPath: project.videoUrl ?? null,
    thumbnailPath: project.thumbnailUrl ?? null,
    durationMs: project.durationMs,
    runtimeMode: 'demo',
    jobState: JSON.stringify(project.jobState),
    waveformPeaksJson,
    waveformDurationMs,
  })

  await db.insert(transcriptSegments).values(
    project.transcript.map((seg, index) => ({
      id: seg.id,
      projectId: project.id,
      speaker: seg.speaker ?? null,
      text: seg.text,
      startMs: seg.startMs,
      endMs: seg.endMs,
      position: index,
    })),
  )

  await db.insert(extractedItems).values(
    project.extractedItems.map((item, index) => ({
      id: item.id,
      projectId: project.id,
      type: item.type,
      title: item.title,
      content: item.content,
      timestamp: item.timestamp,
      citationsJson: JSON.stringify(item.citations),
      reviewStatus: 'pending' as const,
      position: index,
    })),
  )

  await db.insert(qaMessages).values(
    project.qaMessages.map((msg, index) => ({
      id: msg.id,
      projectId: project.id,
      role: msg.role,
      contentJson: JSON.stringify(msg.content),
      timestamp: msg.timestamp,
      position: index,
    })),
  )

  await db.insert(chapters).values(
    project.chapters.map((ch, index) => ({
      id: ch.id,
      projectId: project.id,
      title: ch.title,
      summary: ch.summary,
      startMs: ch.startMs,
      endMs: ch.endMs,
      position: index,
    })),
  )

  console.log(
    `Seeded project ${project.id} with ${project.transcript.length} segments, ${project.extractedItems.length} extracted items, ${project.qaMessages.length} Q&A messages, ${project.chapters.length} chapters`,
  )
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
