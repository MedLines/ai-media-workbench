import { sampleProject } from '@/data/sample-project'
import type {
  AssistantQaMessage,
  QaBlock,
  SourceCitation,
  StructuredAnswer,
  TranscriptSegment,
  UserQaMessage,
} from '@/lib/workbench/types'

/**
 * Pre-written answers for the hosted demo. The hosted demo has no model behind it, so every answer
 * here is written ahead of time and cites real segments of the "How a Laser Works" transcript.
 * Typed questions are matched to an entry by keyword; anything else falls back to a transcript search.
 */

const transcript: TranscriptSegment[] = sampleProject.transcript
const segmentsById = new Map(transcript.map((segment) => [segment.id, segment]))

function cite(...segmentIds: string[]): SourceCitation {
  return {
    ranges: segmentIds.map((id) => {
      const segment = segmentsById.get(id)
      if (!segment) throw new Error(`Scripted demo answer cites unknown segment ${id}`)
      return { segmentId: segment.id, startMs: segment.startMs, endMs: segment.endMs, text: segment.text }
    }),
  }
}

function answer(...blocks: QaBlock[]): StructuredAnswer {
  const seen = new Set<string>()
  const ranges = blocks
    .flatMap((block) => block.citations?.ranges ?? [])
    .filter((range) => (seen.has(range.segmentId) ? false : (seen.add(range.segmentId), true)))
    .sort((a, b) => a.startMs - b.startMs)
  return { kind: 'blocks', blocks, citations: { ranges } }
}

export interface ScriptedQa {
  question: string
  /** Words that point a typed question at this answer. Matched against word stems. */
  keywords: string[]
  answer: StructuredAnswer
}

function seededAnswer(questionId: string): { question: string; answer: StructuredAnswer } {
  const index = sampleProject.qaMessages.findIndex((message) => message.id === questionId)
  const question = sampleProject.qaMessages[index] as UserQaMessage
  const reply = sampleProject.qaMessages[index + 1] as AssistantQaMessage
  return { question: question.content, answer: reply.content as StructuredAnswer }
}

const retina = seededAnswer('qa-01')
const inversion = seededAnswer('qa-03')
const mirrors = seededAnswer('qa-05')

export const SCRIPTED_QA: ScriptedQa[] = [
  {
    ...retina,
    keywords: ['retina', 'eye', 'surgeon', 'surgery', 'green', 'detach', 'blind', 'weld', 'micron'],
  },
  {
    question: 'What are the three things that make laser light special?',
    keywords: ['three', 'characteristic', 'property', 'special', 'unique', 'different', 'ordinary'],
    answer: answer(
      {
        kind: 'paragraph',
        text: 'Laser light has three characteristics that ordinary light lacks: it is coherent, it travels as a narrow beam of parallel rays, and it has nearly a single wavelength. The video calls producing all three at once "a tour de force of engineering."',
        citations: cite('seg-04', 'seg-15'),
      },
      {
        kind: 'list',
        items: [
          'Coherent: the crests and troughs of every light wave in the beam match up',
          'Narrow: the rays run parallel, so the beam can hit a spot as small as 30 microns',
          'Single wavelength: one colour, chosen by the length of the ruby rod',
        ],
        citations: cite('seg-50', 'seg-51', 'seg-13', 'seg-14', 'seg-65', 'seg-66'),
      },
    ),
  },
  {
    question: 'How does a glow-in-the-dark toy explain how a laser works?',
    keywords: ['glow', 'dark', 'toy', 'zinc', 'copper', 'coating', 'absorb', 'energy', 'electron', 'principle'],
    answer: answer(
      {
        kind: 'paragraph',
        text: 'The toy shows the basic idea. Its zinc-copper coating absorbs energy from a light source, which promotes electrons to higher energy levels. When the light is switched off, the electrons slowly fall back to their ground state and give off the lost energy as light.',
        citations: cite('seg-17', 'seg-18', 'seg-19', 'seg-20', 'seg-21', 'seg-22', 'seg-23', 'seg-24'),
      },
      {
        kind: 'quote',
        text: 'A close related phenomenon lies at the heart of a laser.',
        attribution: 'Bill Hammack',
        citations: cite('seg-25'),
      },
    ),
  },
  {
    question: 'Why does the ruby glow red when the glass beads do not?',
    keywords: ['ruby', 'glass', 'bead', 'red', 'blue', 'glow', 'shine', 'immediately'],
    answer: answer(
      {
        kind: 'paragraph',
        text: 'Under the same blue light, the red glass beads do nothing much, but the ruby glows red. Unlike the glow-in-the-dark ball, the ruby lights up at once and goes dark as soon as the blue light is shut off. That fast, light-driven glow is what made ruby the material for the first laser.',
        citations: cite('seg-27', 'seg-28', 'seg-29', 'seg-30', 'seg-31', 'seg-26'),
      },
    ),
  },
  {
    question: 'Who built the first laser, and how?',
    keywords: ['first', 'who', 'built', 'invent', 'maiman', 'mayman', '1960', 'history', 'xenon', 'flash', 'lamp'],
    answer: answer(
      {
        kind: 'paragraph',
        text: 'Ted Maiman demonstrated the first laser in 1960. He took a cylinder of ruby and surrounded it with a xenon arc flash lamp, the kind used in aerial photography. An intense burst of light from the lamp started the lasing.',
        citations: cite('seg-32', 'seg-33', 'seg-34'),
      },
      {
        kind: 'list',
        items: [
          'A weak lamp only makes incoherent light, a spread of colours and intensities',
          'A powerful lamp, flashed repeatedly ("pumping"), is what makes a laser possible',
          'He silvered both ends of the rod so they act as mirrors',
        ],
        citations: cite('seg-39', 'seg-41', 'seg-42', 'seg-56'),
      },
    ),
  },
  {
    ...inversion,
    keywords: ['population', 'inversion', 'pump', 'pumping', 'excited', 'ground', 'state', 'level'],
  },
  {
    question: 'What is stimulated emission?',
    keywords: ['stimulated', 'emission', 'avalanche', 'photon', 'coherent', 'decay', 'identical'],
    answer: answer(
      {
        kind: 'paragraph',
        text: 'When electrons in a population inversion fall back to the ground state, the photon one electron releases makes other excited electrons decay at the same moment and release nearly identical photons. The video calls it an avalanche. The result is coherent light: every wave in the beam lines up crest to crest.',
        citations: cite('seg-46', 'seg-47', 'seg-48', 'seg-49', 'seg-50', 'seg-51'),
      },
      {
        kind: 'quote',
        text: 'It starts an avalanche called stimulated emission.',
        attribution: 'Bill Hammack',
        citations: cite('seg-47'),
      },
    ),
  },
  {
    ...mirrors,
    keywords: ['mirror', 'silver', 'cavity', 'resonant', 'parallel', 'narrow', 'beam', 'wavelength', 'standing', 'wave', 'rod'],
  },
  {
    question: 'How is a laser pointer different from the ruby laser?',
    keywords: ['pointer', 'semiconductor', 'diode', 'modern', 'today', 'cheap', 'different', 'difference'],
    answer: answer(
      {
        kind: 'paragraph',
        text: 'A laser pointer makes its light with a semiconductor diode instead of a flash-pumped ruby rod. Lasers have become easy and cheap to make since 1960, but the video stresses that the essential principles have not changed.',
        citations: cite('seg-69', 'seg-70', 'seg-71', 'seg-72'),
      },
    ),
  },
  {
    question: 'Summarise the video in three points',
    keywords: ['summary', 'summarise', 'summarize', 'overview', 'tldr', 'about', 'main', 'points', 'video'],
    answer: answer(
      {
        kind: 'list',
        items: [
          'Laser light is coherent, narrow and nearly one wavelength, which is why surgeons can use it to reattach retinas',
          'Pumping a ruby rod with a flash lamp creates a population inversion, and stimulated emission turns it into coherent light',
          'Parallel silvered mirrors make a resonant cavity that narrows the beam and picks a single wavelength',
        ],
        citations: cite('seg-04', 'seg-05', 'seg-42', 'seg-43', 'seg-47', 'seg-50', 'seg-57', 'seg-59', 'seg-62'),
      },
    ),
  },
]

/** The exchange already in the chat when the demo opens, so the first view shows a cited answer. */
export const DEMO_OPENING_MESSAGES = sampleProject.qaMessages.slice(0, 2)

const STOP_WORDS = new Set(
  'a an and are as at be but by can do does did for from how i in into is it its me of on or so that the their them then there these they this to was what when where which who why will with you your about tell explain show does mean means'.split(
    ' ',
  ),
)

/** A rough stem so "mirrors", "mirrored" and "mirror" meet. Good enough for one transcript. */
function stem(word: string): string {
  return word
    .replace(/(ings|ing|ies|ied|es|ed|s)$/, (suffix) => (suffix === 'ies' || suffix === 'ied' ? 'y' : ''))
    .replace(/e$/, '')
}

function words(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((word) => !STOP_WORDS.has(word)).map(stem)
}

function bestScriptedMatch(question: string): ScriptedQa | null {
  const asked = new Set(words(question))
  if (asked.size === 0) return null

  let best: { entry: ScriptedQa; score: number } | null = null
  for (const entry of SCRIPTED_QA) {
    if (entry.question.toLowerCase() === question.trim().toLowerCase()) return entry
    const keys = new Set(entry.keywords.map(stem))
    const fromQuestion = new Set(words(entry.question))
    let score = 0
    for (const word of asked) {
      if (keys.has(word)) score += 2
      else if (fromQuestion.has(word)) score += 1
    }
    if (score > 0 && (!best || score > best.score)) best = { entry, score }
  }
  return best && best.score >= 2 ? best.entry : null
}

function transcriptSearch(question: string): StructuredAnswer {
  const asked = new Set(words(question))
  const ranked = transcript
    .map((segment) => ({ segment, score: words(segment.text).filter((word) => asked.has(word)).length }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.segment.startMs - b.segment.startMs)
    .slice(0, 3)
    .sort((a, b) => a.segment.startMs - b.segment.startMs)

  if (ranked.length === 0) {
    return answer({
      kind: 'paragraph',
      text: "I couldn't find that in this video. This demo answers from a set of pre-written responses about lasers, so try one of the suggested questions below. The full app answers any question with your own model.",
    })
  }

  const ids = ranked.map((hit) => hit.segment.id)
  return answer(
    {
      kind: 'paragraph',
      text: `This demo has no pre-written answer for that, but the video touches on it here. Play a source to hear the moment in context.`,
      citations: cite(...ids),
    },
    {
      kind: 'list',
      items: ranked.map((hit) => hit.segment.text),
      citations: cite(...ids),
    },
  )
}

export function answerDemoQuestion(question: string): StructuredAnswer {
  return bestScriptedMatch(question)?.answer ?? transcriptSearch(question)
}

export const DEMO_SUGGESTED_QUESTIONS = SCRIPTED_QA.map((entry) => entry.question).filter(
  (question) => !DEMO_OPENING_MESSAGES.some((message) => message.role === 'user' && message.content === question),
)
