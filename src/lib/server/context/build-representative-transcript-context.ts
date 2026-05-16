type TranscriptSeg = { id: string; startMs: number; endMs: number; text: string; speaker?: string }

export interface RepresentativeContextDiagnostics {
  totalSegments: number
  selectedSegments: number
  durationMs: number
  approxChars: number
  approxTokens: number
}

export interface RepresentativeContextResult {
  segments: TranscriptSeg[]
  diagnostics: RepresentativeContextDiagnostics
}

export interface BuildRepresentativeContextOptions {
  maxSegments?: number
}

const DEFAULT_MAX_SEGMENTS = 120
const BOUNDARY_HINT_REGEX = /\b(next|now|first|second|third|moving on|let us|let's|in conclusion|to summarize|wrap up|finally|introduction|overview)\b/i

function estimateTokens(chars: number): number {
  return Math.max(1, Math.round(chars / 4))
}

function findNearestIndexByTime(segments: TranscriptSeg[], targetMs: number): number {
  let bestIndex = 0
  let bestDistance = Number.POSITIVE_INFINITY

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    const center = Math.round((seg.startMs + seg.endMs) / 2)
    const dist = Math.abs(center - targetMs)
    if (dist < bestDistance) {
      bestDistance = dist
      bestIndex = i
    }
  }

  return bestIndex
}

export function buildRepresentativeTranscriptContext(
  transcript: TranscriptSeg[],
  options?: BuildRepresentativeContextOptions,
): RepresentativeContextResult {
  const maxSegments = options?.maxSegments ?? DEFAULT_MAX_SEGMENTS

  if (transcript.length === 0) {
    return {
      segments: [],
      diagnostics: {
        totalSegments: 0,
        selectedSegments: 0,
        durationMs: 0,
        approxChars: 0,
        approxTokens: 0,
      },
    }
  }

  const ordered = [...transcript].sort((a, b) => a.startMs - b.startMs)
  const firstStart = ordered[0].startMs
  const lastEnd = ordered[ordered.length - 1].endMs
  const durationMs = Math.max(0, lastEnd - firstStart)

  if (ordered.length <= maxSegments) {
    const approxChars = ordered.reduce((sum, s) => sum + s.text.length, 0)
    return {
      segments: ordered,
      diagnostics: {
        totalSegments: ordered.length,
        selectedSegments: ordered.length,
        durationMs,
        approxChars,
        approxTokens: estimateTokens(approxChars),
      },
    }
  }

  const slots = Math.max(3, maxSegments)
  const selectedIndices = new Set<number>([0, ordered.length - 1])

  for (let i = 0; i < slots; i++) {
    const ratio = slots <= 1 ? 0 : i / (slots - 1)
    const targetMs = firstStart + Math.round(durationMs * ratio)
    selectedIndices.add(findNearestIndexByTime(ordered, targetMs))
  }

  const boundaryCandidates: number[] = []
  for (let i = 1; i < ordered.length - 1; i++) {
    if (BOUNDARY_HINT_REGEX.test(ordered[i].text)) {
      boundaryCandidates.push(i)
    }
  }

  for (const idx of boundaryCandidates) {
    if (selectedIndices.size >= maxSegments) break
    selectedIndices.add(idx)
    if (selectedIndices.size < maxSegments && idx - 1 >= 0) selectedIndices.add(idx - 1)
    if (selectedIndices.size < maxSegments && idx + 1 < ordered.length) selectedIndices.add(idx + 1)
  }

  const selected = [...selectedIndices]
    .sort((a, b) => a - b)
    .slice(0, maxSegments)
    .map((idx) => ordered[idx])
    .sort((a, b) => a.startMs - b.startMs)

  const approxChars = selected.reduce((sum, s) => sum + s.text.length, 0)

  return {
    segments: selected,
    diagnostics: {
      totalSegments: ordered.length,
      selectedSegments: selected.length,
      durationMs,
      approxChars,
      approxTokens: estimateTokens(approxChars),
    },
  }
}
