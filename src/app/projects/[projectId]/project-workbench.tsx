'use client'

import WavePlayer from '@/components/waves-cn/wave-player'
import WaveVideo from '@/components/waves-cn/wave-video'
import { formatTime } from '@/lib/workbench/format-time'
import type {
  Chapter,
  ExtractedItem,
  JobState,
  MediaKind,
  QaMessage,
  RuntimeMode,
  TranscriptSegment,
  WaveformData,
} from '@/lib/workbench/types'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { AskQuestionPanel } from './ask-question-panel'
import { DeleteProjectButton } from './delete-project-button'
import { GenerateChaptersButton } from './generate-chapters-button'
import { GenerateExtractedItemsButton } from './generate-extracted-items-button'
import { ProjectProcessingPanel } from './project-processing-panel'
import { TranscriptSegmentRow } from './transcript-segment-row'

interface PlaybackController {
  setTime: (seconds: number) => void
  play: () => Promise<void>
  pause: () => void
}

type SecondaryPanel = 'chapters' | 'items' | 'qa'
type PlaybackView = 'video' | 'transcript'

const extractedItemTypeLabel: Record<ExtractedItem['type'], string> = {
  quote: 'Quote',
  insight: 'Insight',
  key_moment: 'Key moment',
}

interface ActiveRange {
  startMs: number
  endMs: number
  segmentId: string | null
}

function clipHref(projectId: string, startMs: number, endMs: number): string {
  return `/projects/${projectId}/clip?startMs=${startMs}&endMs=${endMs}`
}

function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00'
  return formatTime(ms)
}

function highlightMatches(text: string, query: string): React.ReactNode {
  if (!query) return text
  const lowerText = text.toLowerCase()
  const parts: React.ReactNode[] = []
  let lastIndex = 0
  let key = 0
  let matchIndex = lowerText.indexOf(query)
  while (matchIndex !== -1) {
    if (matchIndex > lastIndex) {
      parts.push(text.slice(lastIndex, matchIndex))
    }
    parts.push(
      <mark key={key++} className="rounded bg-[#ff6a1a] px-0.5 text-[#050505]">
        {text.slice(matchIndex, matchIndex + query.length)}
      </mark>
    )
    lastIndex = matchIndex + query.length
    matchIndex = lowerText.indexOf(query, lastIndex)
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }
  return parts.length > 0 ? <>{parts}</> : text
}

interface ProjectWorkbenchProps {
  projectId: string
  segments: TranscriptSegment[]
  extractedItems: ExtractedItem[]
  chapters: Chapter[]
  qaMessages: QaMessage[]
  mediaSrc: string
  mediaKind: MediaKind
  initialJobState: JobState
  runtimeMode: RuntimeMode
  projectTitle: string
  initialLatestExtractedItemCreatedAt: string | null
  initialLatestChapterCreatedAt: string | null
  waveform?: WaveformData
}

export function ProjectWorkbench({
  projectId,
  segments,
  extractedItems,
  chapters,
  qaMessages,
  mediaSrc,
  mediaKind,
  initialJobState,
  runtimeMode,
  projectTitle,
  initialLatestExtractedItemCreatedAt,
  initialLatestChapterCreatedAt,
  waveform,
}: ProjectWorkbenchProps) {
  const wavesurferRef = useRef<PlaybackController | null>(null)
  const segmentRefs = useRef<Map<string, HTMLElement>>(new Map())
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [highlightedSegmentId, setHighlightedSegmentId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [panel, setPanel] = useState<SecondaryPanel>('chapters')
  const [playbackView, setPlaybackView] = useState<PlaybackView>(mediaKind === 'video' ? 'video' : 'transcript')
  const [activeMatchIndex, setActiveMatchIndex] = useState(0)
  const [activeRange, setActiveRange] = useState<ActiveRange | null>(null)
  const [playbackMs, setPlaybackMs] = useState(0)
  const [localSegments, setLocalSegments] = useState(segments)

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const durationMs = useMemo(() => {
    return localSegments.reduce((max, seg) => Math.max(max, seg.endMs), 0)
  }, [localSegments])

  const matchedSegmentIds = useMemo(() => {
    if (!normalizedQuery) return []
    const ids: string[] = []
    for (const seg of localSegments) {
      const haystack = `${seg.text} ${seg.speaker ?? ''}`.toLowerCase()
      if (haystack.includes(normalizedQuery)) {
        ids.push(seg.id)
      }
    }
    return ids
  }, [localSegments, normalizedQuery])

  const matchSet = useMemo(() => {
    if (!normalizedQuery) return null
    return new Set(matchedSegmentIds)
  }, [normalizedQuery, matchedSegmentIds])

  const safeMatchIndex = matchedSegmentIds.length > 0
    ? Math.min(activeMatchIndex, matchedSegmentIds.length - 1)
    : 0

  const activeSegmentId = normalizedQuery && matchedSegmentIds.length > 0
    ? matchedSegmentIds[safeMatchIndex]
    : null

  const selectedSegment = useMemo(() => {
    const focusId = activeRange?.segmentId ?? highlightedSegmentId ?? selectedId
    if (!focusId) return null
    return localSegments.find((seg) => seg.id === focusId) ?? null
  }, [activeRange?.segmentId, highlightedSegmentId, selectedId, localSegments])

  const playbackFocusMs = playbackMs > 0
    ? playbackMs
    : activeRange?.startMs ?? selectedSegment?.startMs ?? localSegments[0]?.startMs ?? 0

  const currentPlaybackSegment = useMemo(() => {
    if (localSegments.length === 0) return null
    return localSegments.find((seg) => playbackFocusMs >= seg.startMs && playbackFocusMs < seg.endMs)
      ?? localSegments.find((seg) => seg.id === selectedSegment?.id)
      ?? localSegments.at(-1)
      ?? null
  }, [localSegments, playbackFocusMs, selectedSegment?.id])

  const focusStartMs = currentPlaybackSegment?.startMs ?? playbackFocusMs

  const currentChapter = useMemo(() => {
    if (chapters.length === 0) return null
    return chapters.find((chapter) => focusStartMs >= chapter.startMs && focusStartMs < chapter.endMs) ?? chapters[0]
  }, [chapters, focusStartMs])

  const inlineTranscriptSegmentId = currentPlaybackSegment?.id ?? selectedSegment?.id ?? localSegments[0]?.id ?? null

  useEffect(() => {
    if (!activeSegmentId) return
    const el = segmentRefs.current.get(activeSegmentId)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [activeSegmentId])

  const playRange = useCallback((startMs: number, endMs: number, segmentId: string | null) => {
    const player = wavesurferRef.current
    if (!player) return
    setPlaybackMs(startMs)
    if (endMs <= startMs) {
      player.setTime(startMs / 1000)
      player.play().catch(() => {})
      return
    }
    setActiveRange({ startMs, endMs, segmentId })
    player.setTime(startMs / 1000)
    player.play().catch(() => {})
    if (segmentId) {
      setHighlightedSegmentId(segmentId)
      setSelectedId(null)
    }
  }, [])

  const handlePlayerTimeUpdate = useCallback((currentTime: number) => {
    setPlaybackMs(currentTime * 1000)
    const player = wavesurferRef.current
    if (!player || !activeRange) return
    if (currentTime >= activeRange.endMs / 1000) {
      player.pause()
      setActiveRange(null)
    }
  }, [activeRange])

  function handleSegmentClick(seg: TranscriptSegment) {
    playRange(seg.startMs, seg.endMs, seg.id)
    setSelectedId(seg.id)
    setHighlightedSegmentId(null)
  }

  function handleCitationClick(startMs: number, endMs: number, segmentId: string) {
    playRange(startMs, endMs, segmentId)
  }

  function handleChapterClick(ch: Chapter) {
    playRange(ch.startMs, ch.endMs, null)
    setHighlightedSegmentId(null)
    setSelectedId(null)
  }

  function handleSearchChange(value: string) {
    setSearchQuery(value)
    setActiveMatchIndex(0)
  }

  function handleNextMatch() {
    if (matchedSegmentIds.length === 0) return
    setActiveMatchIndex((safeMatchIndex + 1) % matchedSegmentIds.length)
  }

  function handlePrevMatch() {
    if (matchedSegmentIds.length === 0) return
    setActiveMatchIndex((safeMatchIndex - 1 + matchedSegmentIds.length) % matchedSegmentIds.length)
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-6">
        <div className="grid gap-6 xl:grid-cols-[260px_minmax(0,1fr)] xl:items-start">
          <aside className="space-y-5 xl:sticky xl:top-20">
            <section className="rounded-[24px] border border-[#2f3032] bg-[#000000] p-[18px]">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#707070]">Status</h2>
              <ProjectProcessingPanel
                projectId={projectId}
                initialJobState={initialJobState}
                runtimeMode={runtimeMode}
              />
            </section>

            {(segments.length > 0 || chapters.length > 0 || extractedItems.length > 0 || qaMessages.length > 0) && (
              <section className="rounded-[24px] border border-[#2f3032] bg-[#000000] p-[18px]">
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#707070]">Export</h2>
                <div className="flex flex-col gap-2">
                  {segments.length > 0 && (
                    <>
                      <a
                        href={`/projects/${projectId}/transcript?format=txt`}
                        className="rounded-full border border-[#303236] bg-[#151515] px-4 py-3 text-center text-sm text-[#cfcfcf] transition-[border-color,color] duration-150 hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96]"
                      >
                        Transcript (.txt)
                      </a>
                      <a
                        href={`/projects/${projectId}/transcript?format=md`}
                        className="rounded-full border border-[#303236] bg-[#151515] px-4 py-3 text-center text-sm text-[#cfcfcf] transition-[border-color,color] duration-150 hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96]"
                      >
                        Transcript (.md)
                      </a>
                    </>
                  )}
                  <a
                    href={`/projects/${projectId}/report`}
                    className="rounded-full border border-[#303236] bg-[#151515] px-4 py-3 text-center text-sm text-[#cfcfcf] transition-[border-color,color] duration-150 hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96]"
                  >
                    Full Report (.md)
                  </a>
                </div>
              </section>
            )}

            <section className="rounded-[24px] border border-[#522123] bg-[#1b0d0d] p-[18px]">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-red-500">Danger Zone</h2>
              <DeleteProjectButton projectId={projectId} projectTitle={projectTitle} />
            </section>
          </aside>

          <section className="min-w-0 rounded-[24px] border border-[#2f3032] bg-[#161616] p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#707070]">Playback</p>
                <h2 className="mt-2 max-w-3xl text-balance text-[24px] font-semibold leading-tight text-[#f5f5f5] md:text-[28px]">
                  Navigate the transcript against the source media
                </h2>
                <p className="mt-2 text-pretty text-sm text-[#8f8f8f]">
                  Playback stays synced with chapters, transcript search, extracted citations, and Q&A references.
                </p>
              </div>
              {mediaKind === 'video' && (
                <div className="flex items-center gap-2">
                  <PlaybackViewPill active={playbackView === 'video'} onClick={() => setPlaybackView('video')}>
                    Video
                  </PlaybackViewPill>
                  <PlaybackViewPill active={playbackView === 'transcript'} onClick={() => setPlaybackView('transcript')}>
                    Transcript
                  </PlaybackViewPill>
                </div>
              )}
            </div>

            <div className="mt-5">
              <MediaDeck
                mediaKind={mediaKind}
                playbackView={playbackView}
                mediaSrc={mediaSrc}
                durationLabel={formatDuration(durationMs)}
                rangeLabel={
                  activeRange
                    ? `${formatTime(activeRange.startMs)} selected range`
                    : currentPlaybackSegment
                      ? `${formatTime(currentPlaybackSegment.startMs)} active segment`
                      : selectedSegment
                        ? `${formatTime(selectedSegment.startMs)} active segment`
                      : 'Transcript ready'
                }
                transcriptSegments={localSegments}
                inlineTranscriptSegmentId={inlineTranscriptSegmentId}
                currentPlaybackSegment={currentPlaybackSegment}
                waveform={waveform}
                onReady={(wavesurfer) => {
                  wavesurferRef.current = wavesurfer
                }}
                onDestroy={() => {
                  wavesurferRef.current = null
                }}
                onTimeUpdate={handlePlayerTimeUpdate}
              />
            </div>
          </section>
        </div>

        <section id="project-transcript-panel" className="rounded-[24px] border border-[#2f3032] bg-[#161616] p-4">
          <div className="rounded-[16px] border border-[#303236] bg-[#171717] px-4 py-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <label htmlFor="project-transcript-search" className="sr-only">
                Search transcript
              </label>
              <input
                id="project-transcript-search"
                type="search"
                placeholder="Search transcript"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="min-h-10 flex-1 bg-transparent text-sm font-medium text-[#f5f5f5] placeholder:text-[#f5f5f5] focus:outline-none"
              />
              <div className="flex items-center gap-2 text-xs text-[#8a8a8a]">
                <span className="tabular-nums">
                  {matchedSegmentIds.length > 0 ? `${safeMatchIndex + 1}/${matchedSegmentIds.length}` : normalizedQuery ? '0/0' : ''}
                </span>
                <button
                  type="button"
                  disabled={matchedSegmentIds.length === 0}
                  onClick={handlePrevMatch}
className="grid min-h-[40px] size-10 place-items-center rounded-full border border-[#303236] text-[#c8c8c8] transition-[border-color,color] hover:border-[#ff6a1a] hover:text-[#ff6a1a] disabled:opacity-40 active:scale-[0.96]"
                aria-label="Previous transcript match"
              >
                ↑
              </button>
              <button
                type="button"
                disabled={matchedSegmentIds.length === 0}
                onClick={handleNextMatch}
                className="grid min-h-[40px] size-10 place-items-center rounded-full border border-[#303236] text-[#c8c8c8] transition-[border-color,color] hover:border-[#ff6a1a] hover:text-[#ff6a1a] disabled:opacity-40 active:scale-[0.96]"
                  aria-label="Next transcript match"
                >
                  ↓
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 h-[min(56vh,720px)] overflow-y-auto rounded-[20px] border border-[#101010] bg-[#000000] p-4">
            {localSegments.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[#303236] bg-[#090909] px-4 py-10 text-center text-sm text-[#707070]">
                No transcript yet. Start processing to generate searchable transcript segments.
              </div>
            ) : (
              <ol className="space-y-3 text-sm">
                {localSegments.map((seg) => {
                  const isMatch = matchSet ? matchSet.has(seg.id) : true
                  const isActiveMatch = activeSegmentId === seg.id
                  const isSelected = selectedId === seg.id
                  const isHighlighted = highlightedSegmentId === seg.id
                  const isPlaying = activeRange?.segmentId === seg.id || currentPlaybackSegment?.id === seg.id
                  return (
                    <TranscriptSegmentRow
                      key={seg.id}
                      seg={seg}
                      projectId={projectId}
                      isMatch={isMatch}
                      isActiveMatch={isActiveMatch}
                      isSelected={isSelected}
                      isHighlighted={isHighlighted}
                      isPlaying={isPlaying}
                      highlightedText={matchSet ? highlightMatches(seg.text, normalizedQuery) : seg.text}
                      highlightedSpeaker={matchSet && seg.speaker ? highlightMatches(seg.speaker, normalizedQuery) : null}
                      onSegmentClick={handleSegmentClick}
                      onSegmentEdited={(segmentId, newText, newSpeaker) => {
                        setLocalSegments((prev) =>
                          prev.map((s) =>
                            s.id === segmentId ? { ...s, text: newText, speaker: newSpeaker } : s,
                          ),
                        )
                        startTransition(() => {
                          router.refresh()
                        })
                      }}
                      refCallback={(el) => {
                        if (el) segmentRefs.current.set(seg.id, el)
                        else segmentRefs.current.delete(seg.id)
                      }}
                    />
                  )
                })}
              </ol>
            )}
          </div>
        </section>
      </div>

      <aside className="min-h-[720px] rounded-[24px] border border-[#2f3032] bg-[#000000] p-2 xl:sticky xl:top-20 xl:h-[calc(100vh-104px)]">
        <div className="flex h-full min-h-0 flex-col gap-4">
          <div className="grid grid-cols-3 gap-2 rounded-[22px] border border-[#202020] bg-[#090909] p-1.5">
            {([
              ['chapters', 'Chapters'],
              ['items', 'Extracts'],
              ['qa', 'Q&A'],
            ] as [SecondaryPanel, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPanel(key)}
                className={`
                  h-10 rounded-full text-xs font-medium transition-[background-color,color] duration-150 ease-out active:scale-[0.96]
                  ${panel === key
                    ? 'bg-[#343434] text-[#f5f5f5]'
                    : 'text-[#6d6d6d] hover:bg-[#171717] hover:text-[#bdbdbd]'}
                `}
              >
                {label}
              </button>
            ))}
          </div>

          {panel === 'chapters' && (
            <div className="px-2">
              <GenerateChaptersButton
                projectId={projectId}
                initialCount={chapters.length}
                initialLatestCreatedAt={initialLatestChapterCreatedAt}
              />
            </div>
          )}

          {panel === 'items' && (
            <div className="px-2">
              <GenerateExtractedItemsButton
                projectId={projectId}
                initialCount={extractedItems.length}
                initialLatestCreatedAt={initialLatestExtractedItemCreatedAt}
              />
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-5">
            {panel === 'chapters' && (
              <ChaptersPanel
                projectId={projectId}
                chapters={chapters}
                currentChapter={currentChapter}
                onChapterClick={handleChapterClick}
              />
            )}
            {panel === 'items' && (
              <ItemsPanel projectId={projectId} extractedItems={extractedItems} onCitationClick={handleCitationClick} />
            )}
            {panel === 'qa' && (
              <AskQuestionPanel
                projectId={projectId}
                qaMessages={qaMessages}
                onCitationClick={handleCitationClick}
                showHeader={false}
                className="min-h-full"
              />
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}

function MetricPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center rounded-full border border-[#313335] bg-[#151515] px-3 text-[11px] font-medium text-[#c5c5c5]">
      {children}
    </span>
  )
}

function MediaDeck({
  mediaKind,
  playbackView,
  mediaSrc,
  rangeLabel,
  durationLabel,
  transcriptSegments,
  inlineTranscriptSegmentId,
  currentPlaybackSegment,
  waveform,
  onReady,
  onDestroy,
  onTimeUpdate,
}: {
  mediaKind: MediaKind
  playbackView: PlaybackView
  mediaSrc: string
  rangeLabel: string
  durationLabel: string
  transcriptSegments: TranscriptSegment[]
  inlineTranscriptSegmentId: string | null
  currentPlaybackSegment: TranscriptSegment | null
  waveform?: WaveformData
  onReady: (wavesurfer: PlaybackController) => void
  onDestroy: () => void
  onTimeUpdate: (currentTime: number, duration: number) => void
}) {
  if (mediaKind === 'video') {
    return (
      <div className="rounded-[20px] border border-[#202020] bg-[#090909] p-4">
        {playbackView === 'transcript' && (
          <div className="space-y-4">
            <InlineTranscriptStage
              segments={transcriptSegments}
              activeSegmentId={inlineTranscriptSegmentId}
              currentPlaybackSegment={currentPlaybackSegment}
            />
          </div>
        )}

        <div className={playbackView === 'transcript' ? 'mt-4' : undefined}>
          <WaveVideo
            url={mediaSrc}
            waveColor="#303030ff"
            progressColor="#ff6a1a"
            waveHeight={56}
            barWidth={2}
            barGap={1}
            barRadius={10}
            showVideo={playbackView === 'video'}
            hideTimeDisplay
            waveform={waveform}
            className="max-w-none space-y-4"
            videoClassName="aspect-video min-h-[320px] w-full rounded-[20px] border border-[#202020] bg-[#050505] object-contain"
            waveformClassName="rounded-[20px] border border-[#202020] bg-[#090909] px-4 py-4 text-[#f5f5f5]"
            waveClassName="min-w-0"
            waveHeader={<PlaybackDockHeader rangeLabel={rangeLabel} durationLabel={durationLabel} />}
            onWaveSurferReady={onReady}
            onWaveSurferDestroy={onDestroy}
            onTimeUpdate={onTimeUpdate}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-[20px] border border-[#202020] bg-[#090909] p-4">
      <div className="space-y-4">
        <InlineTranscriptStage
          segments={transcriptSegments}
          activeSegmentId={inlineTranscriptSegmentId}
          currentPlaybackSegment={currentPlaybackSegment}
        />
        <WavePlayer
          src={mediaSrc}
          waveColor="#303030ff"
          progressColor="#ff6a1a"
          waveHeight={56}
          barWidth={2}
          barGap={1}
          barRadius={10}
          hideTimeDisplay
          waveform={waveform}
          waveHeader={<PlaybackDockHeader rangeLabel={rangeLabel} durationLabel={durationLabel} />}
          className="max-w-none space-y-4"
          waveformClassName="rounded-[20px] border border-[#202020] bg-[#090909] px-4 py-4 text-[#f5f5f5]"
          waveClassName="min-w-0"
          onWaveSurferReady={onReady}
          onWaveSurferDestroy={onDestroy}
          onTimeUpdate={onTimeUpdate}
        />
      </div>
    </div>
  )
}

function PlaybackDockHeader({ rangeLabel, durationLabel }: { rangeLabel: string; durationLabel: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3 text-[11px] tabular-nums text-[#8a8a8a]">
      <span className="uppercase tracking-[0.18em] text-[#707070]">{rangeLabel}</span>
      <span>{durationLabel}</span>
    </div>
  )
}

function PlaybackViewPill({
  children,
  active = false,
  onClick,
}: {
  children: React.ReactNode
  active?: boolean
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium transition-[background-color,color,border-color] duration-150 ease-out active:scale-[0.96] ${
        active
          ? 'border-[#303236] bg-[#171717] text-[#f5f5f5]'
          : 'border-[#303236] bg-[#111111] text-[#bdbdbd] hover:border-[#4b4d50] hover:text-[#f0f0f0]'
      }`}
    >
      {children}
    </button>
  )
}

function InlineTranscriptStage({
  segments,
  activeSegmentId,
  currentPlaybackSegment,
}: {
  segments: TranscriptSegment[]
  activeSegmentId: string | null
  currentPlaybackSegment: TranscriptSegment | null
}) {
  const activeIndex = segments.findIndex((segment) => segment.id === activeSegmentId)
  const safeIndex = activeIndex >= 0 ? activeIndex : 0
  const previousSegment = safeIndex > 0 ? segments[safeIndex - 1] : null
  const activeSegment = segments[safeIndex] ?? null
  const nextSegment = safeIndex < segments.length - 1 ? segments[safeIndex + 1] : null

  return (
    <div className="flex h-[420px] flex-col rounded-[20px] border border-[#202020] bg-[#050505] px-6 py-8">
      <div className="grid flex-1 content-center gap-8 overflow-hidden [grid-template-rows:92px_144px_92px]">
        <InlineTranscriptLine segment={previousSegment} dimmed />
        <InlineTranscriptLine segment={activeSegment} active />
        <InlineTranscriptLine segment={nextSegment} dimmed />
      </div>

      <div className="mt-8 flex items-center justify-between gap-4 border-t border-[#202020] pt-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#707070]">Current speaker</p>
          <p className="mt-1 text-sm font-medium text-[#f5f5f5]">{currentPlaybackSegment?.speaker ?? 'Transcript sync ready'}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#707070]">Playback focus</p>
          <p className="mt-1 text-pretty text-sm text-[#8d8d8d]">Auto-scrolls with the active segment</p>
        </div>
      </div>
    </div>
  )
}

function InlineTranscriptLine({
  segment,
  active = false,
  dimmed = false,
}: {
  segment: TranscriptSegment | null
  active?: boolean
  dimmed?: boolean
}) {
  const rowHeight = active ? 'h-[144px]' : 'h-[92px]'

  if (!segment) {
    return <div className={rowHeight} aria-hidden="true" />
  }

  return (
    <div
      className={`${rowHeight} overflow-hidden will-change-[transform,opacity] transition-[transform,opacity,filter] duration-500 ease-out ${
        active ? 'translate-y-0 opacity-100' : 'translate-y-0 opacity-30'
      } ${dimmed ? 'scale-[0.985]' : 'scale-100'}`}
    >
      <p className={`mb-2 text-xs uppercase tracking-[0.18em] ${active ? 'text-[#707070]' : 'text-[#4d4d4d]'}`}>
        {segment.speaker ?? 'Transcript'}
      </p>
      <p className={`max-w-3xl overflow-hidden text-balance font-semibold leading-tight [display:-webkit-box] [-webkit-box-orient:vertical] ${
        active
          ? 'text-[32px] text-[#f5f5f5] [-webkit-line-clamp:3]'
          : 'text-[28px] text-[#f5f5f5] [-webkit-line-clamp:2]'
     }`}>
        {segment.text}
      </p>
    </div>
  )
}

function ChaptersPanel({
  projectId,
  chapters,
  currentChapter,
  onChapterClick,
}: {
  projectId: string
  chapters: Chapter[]
  currentChapter: Chapter | null
  onChapterClick: (ch: Chapter) => void
}) {
  if (chapters.length === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-[#303236] bg-[#090909] px-4 py-10 text-sm text-[#707070]">
        No chapters yet. Generate chapters from this panel to build the outline.
      </div>
    )
  }

  const upcomingChapters = currentChapter
    ? chapters.filter((chapter) => chapter.id !== currentChapter.id)
    : chapters

  const currentChapterIndex = currentChapter
    ? chapters.findIndex((chapter) => chapter.id === currentChapter.id)
    : -1

  return (
    <div className="space-y-4">
      {currentChapter && (
        <article className="rounded-[16px] border border-[#7c4a1d] bg-[#090909] p-4">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-balance text-sm font-semibold leading-tight text-[#e5e5e5]">
                {formatTime(currentChapter.startMs)} {currentChapter.title}
              </h2>
            </div>
            <span className="shrink-0 text-xs text-[#ff6a1a]">Active</span>
          </div>
          <p className="text-pretty text-xs leading-relaxed text-[#8f8f8f]">{currentChapter.summary}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onChapterClick(currentChapter)}
              className="rounded-full border border-[#303236] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#d0d0d0] transition-[border-color,color] hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96]"
            >
              Play clip
            </button>
            <a
              href={clipHref(projectId, currentChapter.startMs, currentChapter.endMs)}
              download
              className="rounded-full border border-[#303236] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#d0d0d0] transition-[border-color,color] hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96]"
            >
              View source
            </a>
          </div>
        </article>
      )}

      <ol className="space-y-3">
        {upcomingChapters.map((ch) => {
          const chapterIndex = chapters.findIndex((chapter) => chapter.id === ch.id)
          const relationLabel = currentChapterIndex === -1
            ? null
            : chapterIndex < currentChapterIndex
              ? 'Before'
              : 'After'

          return (
            <li
              key={ch.id}
              className="group rounded-[16px] border border-[#202020] bg-[#090909] p-4 transition-[border-color,background-color] duration-150 ease-out hover:border-[#ff6a1a]/60 hover:bg-[#121212]"
            >
              <button
                type="button"
                onClick={() => onChapterClick(ch)}
                className="w-full text-left"
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h2 className="text-balance text-sm font-semibold text-[#eeeeee] group-hover:text-[#ffffff]">{formatTime(ch.startMs)} {ch.title}</h2>
                  <span className="shrink-0 text-xs text-[#707070]">{relationLabel}</span>
                </div>
                <p className="text-pretty text-xs leading-relaxed text-[#8d8d8d]">{ch.summary}</p>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function ItemsPanel({
  projectId,
  extractedItems,
  onCitationClick,
}: {
  projectId: string
  extractedItems: ExtractedItem[]
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
}) {
  if (extractedItems.length === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-[#303236] bg-[#090909] px-4 py-10 text-sm text-[#707070]">
        No extracted items yet. Generate extracts from this panel.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {extractedItems.map((item) => (
        <article key={item.id} className="rounded-[16px] border border-[#202020] bg-[#090909] p-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="rounded-full border border-[#303236] bg-[#151515] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#bdbdbd]">
              {extractedItemTypeLabel[item.type]}
            </span>
            <span className="text-xs tabular-nums text-[#ff6a1a]">{formatTime(item.timestamp)}</span>
          </div>
          <h2 className="mb-1 text-sm font-semibold text-[#eeeeee]">{item.title}</h2>
          <p className="text-pretty text-xs leading-relaxed text-[#a9a9a9]">{item.content}</p>
          <div className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-[#696969]">
            {item.reviewStatus}
          </div>
          {item.citations.ranges.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-[#202020] pt-3">
              {item.citations.ranges.map((range, rangeIndex) => (
                <span key={`${range.segmentId}-${rangeIndex}`} className="inline-flex overflow-hidden rounded-full border border-[#303236] bg-[#151515]">
                  <button
                    type="button"
                    onClick={() => onCitationClick(range.startMs, range.endMs, range.segmentId)}
                    className="px-2.5 py-1 text-xs font-medium tabular-nums text-[#ff6a1a] transition hover:bg-[#ff6a1a] hover:text-[#050505]"
                    title="Play source"
                  >
                    {formatTime(range.startMs)}
                  </button>
                  <a
                    href={clipHref(projectId, range.startMs, range.endMs)}
                    download
                    className="border-l border-[#303236] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#777777] transition hover:bg-[#171717] hover:text-[#cfcfcf]"
                    title="Download clip"
                  >
                    Clip
                  </a>
                </span>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  )
}
