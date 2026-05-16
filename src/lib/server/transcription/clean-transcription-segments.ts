import type { TranscriptionSegment } from './types'

const MIN_WORD_LENGTH = 1

const PUNCTUATION_ONLY = /^[^\w]+$/
const REPEATED_JUNK_THRESHOLD = 3
const REPEATED_JUNK_WINDOW = 5

interface WhisperSegmentMeta {
  noSpeechProb?: number
  avgLogprob?: number
  compressionRatio?: number
}

interface RawTranscriptionSegment extends TranscriptionSegment {
  noSpeechProb?: number
  avgLogprob?: number
  compressionRatio?: number
}

const NO_SPEECH_PROB_THRESHOLD = 0.6
const AVG_LOGPROB_THRESHOLD = -1.5

function isPunctuationOnly(text: string): boolean {
  return PUNCTUATION_ONLY.test(text)
}

function isWhitespaceOnly(text: string): boolean {
  return text.trim().length === 0
}

function isLowInformationWord(text: string): boolean {
  const words = text.trim().split(/\s+/)
  if (words.length > 2) return false
  return words.every((w) => w.length <= MIN_WORD_LENGTH + 2 && !/[a-z]{4,}/i.test(w))
}

function countRepeatedLowInfoTexts(segments: RawTranscriptionSegment[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const seg of segments) {
    const trimmed = seg.text.trim().toLowerCase()
    if (trimmed.length > 0 && trimmed.length <= 10 && isLowInformationWord(seg.text)) {
      counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1)
    }
  }
  return counts
}

function isInJunkCluster(
  index: number,
  segments: RawTranscriptionSegment[],
  junkTexts: Set<string>,
): boolean {
  let nearbyJunk = 0
  const start = Math.max(0, index - REPEATED_JUNK_WINDOW)
  const end = Math.min(segments.length - 1, index + REPEATED_JUNK_WINDOW)
  for (let i = start; i <= end; i++) {
    const trimmed = segments[i].text.trim().toLowerCase()
    if (junkTexts.has(trimmed)) {
      nearbyJunk++
    }
  }
  return nearbyJunk >= REPEATED_JUNK_THRESHOLD
}

export interface CleanupStats {
  originalCount: number
  cleanedCount: number
  droppedCount: number
  topDroppedTexts: Record<string, number>
}

export function cleanTranscriptionSegments(
  segments: RawTranscriptionSegment[],
): { segments: TranscriptionSegment[]; stats: CleanupStats } {
  const originalCount = segments.length
  const droppedCounts = new Map<string, number>()

  const trimmed = segments.map<RawTranscriptionSegment>((seg) => ({
    ...seg,
    text: seg.text.trim(),
  }))

  const repeatedJunkTexts = new Set<string>()
  const lowInfoCounts = countRepeatedLowInfoTexts(trimmed)
  for (const [text, count] of lowInfoCounts) {
    if (count >= REPEATED_JUNK_THRESHOLD) {
      repeatedJunkTexts.add(text)
    }
  }

  const surviving: TranscriptionSegment[] = []

  for (let i = 0; i < trimmed.length; i++) {
    const seg = trimmed[i]

    if (isWhitespaceOnly(seg.text)) {
      droppedCounts.set(seg.text, (droppedCounts.get(seg.text) ?? 0) + 1)
      continue
    }

    if (isPunctuationOnly(seg.text)) {
      droppedCounts.set(seg.text, (droppedCounts.get(seg.text) ?? 0) + 1)
      continue
    }

    if (seg.endMs <= seg.startMs && seg.endMs !== seg.startMs) {
      droppedCounts.set(seg.text, (droppedCounts.get(seg.text) ?? 0) + 1)
      continue
    }
    if (seg.endMs < seg.startMs) {
      droppedCounts.set(seg.text, (droppedCounts.get(seg.text) ?? 0) + 1)
      continue
    }

    if (seg.noSpeechProb != null && seg.noSpeechProb >= NO_SPEECH_PROB_THRESHOLD) {
      if (isLowInformationWord(seg.text)) {
        droppedCounts.set(seg.text, (droppedCounts.get(seg.text) ?? 0) + 1)
        continue
      }
    }

    if (seg.avgLogprob != null && seg.avgLogprob < AVG_LOGPROB_THRESHOLD) {
      if (isLowInformationWord(seg.text)) {
        droppedCounts.set(seg.text, (droppedCounts.get(seg.text) ?? 0) + 1)
        continue
      }
    }

    if (isLowInformationWord(seg.text) && repeatedJunkTexts.has(seg.text.trim().toLowerCase())) {
      if (isInJunkCluster(i, trimmed, repeatedJunkTexts)) {
        droppedCounts.set(seg.text, (droppedCounts.get(seg.text) ?? 0) + 1)
        continue
      }
    }

    surviving.push({
      text: seg.text,
      startMs: seg.startMs,
      endMs: seg.endMs,
      ...(seg.id ? { id: seg.id } : {}),
      ...(seg.speaker ? { speaker: seg.speaker } : {}),
    })
  }

  const sortedDropped = [...droppedCounts.entries()]
    .sort((a, b) => b[1] - a[1])
  const topDroppedTexts: Record<string, number> = {}
  for (const [text, count] of sortedDropped.slice(0, 5)) {
    topDroppedTexts[text] = count
  }

  const stats: CleanupStats = {
    originalCount,
    cleanedCount: surviving.length,
    droppedCount: originalCount - surviving.length,
    topDroppedTexts,
  }

  if (originalCount !== surviving.length) {
    const junkSummary = Object.entries(topDroppedTexts)
      .map(([text, count]) => `"${text}":${count}`)
      .join(', ')
    console.log(
      `[transcription-cleanup] original=${originalCount} cleaned=${surviving.length} dropped=${stats.droppedCount} repeatedJunk={${junkSummary}}`,
    )
  }

  return { segments: surviving, stats }
}

export function parseWhisperSegmentMeta(
  raw: Record<string, unknown>,
): WhisperSegmentMeta {
  const meta: WhisperSegmentMeta = {}
  if (typeof raw.no_speech_prob === 'number') {
    meta.noSpeechProb = raw.no_speech_prob
  }
  if (typeof raw.avg_logprob === 'number') {
    meta.avgLogprob = raw.avg_logprob
  }
  if (typeof raw.compression_ratio === 'number') {
    meta.compressionRatio = raw.compression_ratio
  }
  return meta
}