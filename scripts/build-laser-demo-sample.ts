/**
 * Regenerates src/data/sample-project.ts from src/data/laser-demo-transcript.json.
 * Run: pnpm tsx scripts/build-laser-demo-sample.ts
 */
import fs from 'node:fs'
import path from 'node:path'
import type {
  ExtractedItem,
  JobState,
  MediaProject,
  QaMessage,
  TranscriptSegment,
} from '../src/lib/workbench/types'

const ROOT = process.cwd()
const TRANSCRIPT_PATH = path.join(ROOT, 'src/data/laser-demo-transcript.json')
const OUTPUT_PATH = path.join(ROOT, 'src/data/sample-project.ts')

interface WhisperSegment {
  start: number
  end: number
  text: string
}

interface WhisperPayload {
  segments: WhisperSegment[]
  info: { duration?: number }
}

function ms(seconds: number): number {
  return Math.round(seconds * 1000)
}

function segRef(id: string, segment: TranscriptSegment) {
  return {
    segmentId: id,
    startMs: segment.startMs,
    endMs: segment.endMs,
    text: segment.text,
  }
}

function buildTranscript(raw: WhisperSegment[]): TranscriptSegment[] {
  return raw.map((segment, index) => ({
    id: `seg-${String(index + 1).padStart(2, '0')}`,
    startMs: ms(segment.start),
    endMs: ms(segment.end),
    text: segment.text.trim(),
  }))
}

function buildChapters(transcript: TranscriptSegment[]) {
  const byStart = (startMs: number) =>
    transcript.find((segment) => segment.startMs >= startMs) ?? transcript[transcript.length - 1]

  const chapters = [
    {
      id: 'ch-01',
      title: 'Lasers in the Real World',
      startMs: 0,
      endMs: 66000,
      summary:
        'From science fiction to barcode scanners and eye surgery — why laser light’s unique properties matter.',
    },
    {
      id: 'ch-02',
      title: 'Light, Energy Levels, and Ruby',
      startMs: 66000,
      endMs: 102000,
      summary:
        'Glow-in-the-dark toys illustrate electron excitation; ruby glows red under blue light unlike ordinary glass.',
    },
    {
      id: 'ch-03',
      title: 'The First Ruby Laser',
      startMs: 102000,
      endMs: 175000,
      summary:
        'Ted Maiman’s 1960 ruby laser, xenon flash pumping, and how intense pumping creates a population inversion.',
    },
    {
      id: 'ch-04',
      title: 'Stimulated Emission and the Cavity',
      startMs: 175000,
      endMs: 248000,
      summary:
        'Coherent light from stimulated emission; parallel mirrors form a resonant cavity for a narrow, single-wavelength beam.',
    },
    {
      id: 'ch-05',
      title: 'From Ruby Rods to Laser Pointers',
      startMs: 248000,
      endMs: ms(rawDuration(transcript)),
      summary:
        'Modern semiconductor diode lasers and Bill Hammack’s closing note on Eight Amazing Engineering Stories.',
    },
  ]

  for (const chapter of chapters) {
    const anchor = byStart(chapter.startMs)
    chapter.startMs = anchor.startMs
  }

  return chapters
}

function rawDuration(transcript: TranscriptSegment[]): number {
  const last = transcript[transcript.length - 1]
  return last ? last.endMs / 1000 : 0
}

function buildExtractedItems(transcript: TranscriptSegment[]): ExtractedItem[] {
  const pick = (index: number) => transcript[index]

  const specs: Array<{
    id: string
    type: ExtractedItem['type']
    title: string
    segmentIndex: number
  }> = [
    {
      id: 'item-01',
      type: 'insight',
      title: 'Why surgeons use green laser light',
      segmentIndex: 7,
    },
    {
      id: 'item-02',
      type: 'quote',
      title: '"A tour de force of engineering"',
      segmentIndex: 14,
    },
    {
      id: 'item-03',
      type: 'key_moment',
      title: 'Maiman’s first ruby laser (1960)',
      segmentIndex: 31,
    },
    {
      id: 'item-04',
      type: 'insight',
      title: 'Population inversion explained',
      segmentIndex: 42,
    },
    {
      id: 'item-05',
      type: 'quote',
      title: '"Stimulated emission avalanche"',
      segmentIndex: 46,
    },
    {
      id: 'item-06',
      type: 'insight',
      title: 'Mirrors create the laser beam',
      segmentIndex: 66,
    },
  ]

  return specs.map((spec) => {
    const segment = pick(spec.segmentIndex)
    return {
      id: spec.id,
      type: spec.type,
      title: spec.title,
      content: segment.text,
      citations: { ranges: [segRef(segment.id, segment)] },
      timestamp: segment.startMs,
      reviewStatus: 'pending' as const,
    }
  })
}

function buildQaMessages(transcript: TranscriptSegment[]): QaMessage[] {
  const s = (index: number) => transcript[index]

  return [
    {
      id: 'qa-01',
      role: 'user',
      content: 'Why do eye surgeons use green laser light to repair a detached retina?',
      timestamp: 1700000000000,
    },
    {
      id: 'qa-02',
      role: 'assistant',
      content: {
        text: 'Green laser light passes through the lens and vitreous humor without being strongly absorbed, so it does not damage tissue on the way in. At the retina, the tissue absorbs the light and the high-intensity beam welds the detached area back in place. The beam is narrow enough to target regions as small as 30 microns.',
        citations: {
          ranges: [segRef(s(7).id, s(7)), segRef(s(10).id, s(10)), segRef(s(13).id, s(13))],
        },
      },
      timestamp: 1700000001000,
    },
    {
      id: 'qa-03',
      role: 'user',
      content: 'What is a population inversion and why does it matter for a laser?',
      timestamp: 1700000002000,
    },
    {
      id: 'qa-04',
      role: 'assistant',
      content: {
        text: 'Repeated high-energy flashes from the pump lamp push so many electrons above the ground state that more sit in an excited level than in the ground state — a population inversion. When those electrons return to the ground state, the light they release can trigger stimulated emission, producing the coherent avalanche that defines laser action.',
        citations: {
          ranges: [segRef(s(41).id, s(41)), segRef(s(42).id, s(42)), segRef(s(45).id, s(45))],
        },
      },
      timestamp: 1700000003000,
    },
    {
      id: 'qa-05',
      role: 'user',
      content: 'How do the mirrors on the ruby rod create a narrow laser beam?',
      timestamp: 1700000004000,
    },
    {
      id: 'qa-06',
      role: 'assistant',
      content: {
        text: 'Silvered, nearly parallel ends form a resonant cavity. Rays misaligned with the axis exit through the sides; aligned light is amplified and narrowed in wavelength by a standing wave that selects particular wavelengths. A small hole or partially silvered mirror lets the intensified light escape as the familiar beam.',
        citations: {
          ranges: [segRef(s(55).id, s(55)), segRef(s(59).id, s(59)), segRef(s(67).id, s(67))],
        },
      },
      timestamp: 1700000005000,
    },
  ]
}

function serializeSample(project: MediaProject): string {
  const jobState: JobState = project.jobState

  return `import type {
  MediaProject,
  JobState,
  TranscriptSegment,
  QaMessage,
  ExtractedItem,
} from '@/lib/workbench/types'

const transcript: TranscriptSegment[] = ${JSON.stringify(project.transcript, null, 2)}

const jobState: JobState = ${JSON.stringify(jobState, null, 2)}

const chapters = ${JSON.stringify(project.chapters, null, 2)}

const qaMessages: QaMessage[] = ${JSON.stringify(project.qaMessages, null, 2)}

const extractedItems: ExtractedItem[] = ${JSON.stringify(project.extractedItems, null, 2)}

export const sampleProject: MediaProject = {
  id: ${JSON.stringify(project.id)},
  title: ${JSON.stringify(project.title)},
  description: ${JSON.stringify(project.description)},
  durationMs: ${project.durationMs},
  audioUrl: ${JSON.stringify(project.audioUrl)},
  transcript,
  jobState,
  qaMessages,
  extractedItems,
  chapters,
}
`
}

function main() {
  if (!fs.existsSync(TRANSCRIPT_PATH)) {
    console.error(`Missing ${TRANSCRIPT_PATH}. Transcribe public/How_a_Laser_Works.webm first.`)
    process.exit(1)
  }

  const payload = JSON.parse(fs.readFileSync(TRANSCRIPT_PATH, 'utf-8')) as WhisperPayload
  const transcript = buildTranscript(payload.segments)
  const durationMs = ms(payload.info.duration ?? rawDuration(transcript))

  const project: MediaProject = {
    id: 'proj-demo-01',
    title: 'How a Laser Works',
    description:
      'Bill Hammack explains how lasers create coherent, narrow, single-wavelength light — from retinal surgery to the first ruby laser and modern laser pointers.',
    durationMs,
    audioUrl: 'data/projects/proj-demo-01/source/how-a-laser-works.webm',
    transcript,
    jobState: { status: 'completed', progress: 100 },
    chapters: buildChapters(transcript),
    qaMessages: buildQaMessages(transcript),
    extractedItems: buildExtractedItems(transcript),
  }

  const output = serializeSample(project)
  fs.writeFileSync(OUTPUT_PATH, output)
  console.log(`Wrote ${OUTPUT_PATH} (${transcript.length} segments, ${durationMs}ms)`)
}

main()
