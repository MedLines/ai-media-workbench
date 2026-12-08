'use client'

import { formatTime } from '@/lib/workbench/format-time'
import type {
  Chapter,
  ExtractedItem,
  JobState,
  MediaKind,
  QaMessage,
  ReviewStatus,
  RuntimeMode,
  TranscriptSegment,
  WaveformData,
} from '@/lib/workbench/types'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { findSegmentIdAtMs } from '@/lib/workbench/find-segment-at-ms'
import { AskQuestionPanel, type LocalQaSource } from './ask-question-panel'
import { ClipExportProvider, useCanExportClips } from './clip-export-context'
import { ClearQaHistoryButton } from './clear-qa-history-button'
import { GenerateChaptersButton } from './generate-chapters-button'
import { GenerateExtractedItemsButton } from './generate-extracted-items-button'
import { TranscriptSegmentRow } from './transcript-segment-row'
import WavePlayer from '@/components/waves-cn/wave-player'
import WaveVideo from '@/components/waves-cn/wave-video'
import { usePlayerDials, type PlayerDials } from '@/components/waves-cn/player-dials'
import { EyeOff, Search, ThumbsUp } from 'lucide-react'
import { setExtractedItemReviewStatusAction } from './actions'
import { useButtonDials } from './button-dials'
import { getFadeShadowStyles, useFadeShadowDials } from './fade-shadow-dials'
import { getWorkbenchCapabilities } from './workbench-capabilities'

interface PlaybackController {
  setTime: (seconds: number) => void
  play: () => Promise<void>
  pause: () => void
}

type SecondaryPanel = 'items' | 'qa'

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
  initialLatestExtractedItemCreatedAt: string | null
  initialLatestChapterCreatedAt: string | null
  waveform?: WaveformData
  readOnly?: boolean
  /** Off in the hosted demo, which has no ffmpeg to cut clips. */
  canExportClips?: boolean
  /** Answers questions in the browser instead of the Q&A stream route (the hosted demo). */
  localQa?: LocalQaSource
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
  initialLatestExtractedItemCreatedAt,
  initialLatestChapterCreatedAt,
  waveform,
  readOnly = false,
  canExportClips = true,
  localQa,
}: ProjectWorkbenchProps) {
  const { canAskQuestions, canMutateProject } = getWorkbenchCapabilities({ runtimeMode, readOnly })
  const wavesurferRef = useRef<PlaybackController | null>(null)
  const rangePlaybackStartRef = useRef(false)
  const lastTickRef = useRef(0)
  const transcriptScrollRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [highlightedSegmentId, setHighlightedSegmentId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [panel, setPanel] = useState<SecondaryPanel>('qa')
  const [activeMatchIndex, setActiveMatchIndex] = useState(0)
  const [activeRange, setActiveRange] = useState<ActiveRange | null>(null)
  const [playbackMs, setPlaybackMs] = useState(0)
  const [localSegments, setLocalSegments] = useState(segments)
  const [prevSegments, setPrevSegments] = useState(segments)
  const [localChapters, setLocalChapters] = useState(chapters)
  const [prevChapters, setPrevChapters] = useState(chapters)
  const [localExtractedItems, setLocalExtractedItems] = useState(extractedItems)
  const [prevExtractedItems, setPrevExtractedItems] = useState(extractedItems)
  if (segments !== prevSegments) {
    setPrevSegments(segments)
    setLocalSegments(segments)
  }
  if (chapters !== prevChapters) {
    setPrevChapters(chapters)
    setLocalChapters(chapters)
  }
  if (extractedItems !== prevExtractedItems) {
    setPrevExtractedItems(extractedItems)
    setLocalExtractedItems(extractedItems)
  }
  const buttonDials = useButtonDials()
  const playerDials = usePlayerDials()
  const fadeShadowDials = useFadeShadowDials()
  const transcriptFadeShadowStyles = getFadeShadowStyles(fadeShadowDials.transcript)
  const qaFadeShadowStyles = getFadeShadowStyles(fadeShadowDials.qa)
  const extractsFadeShadowStyles = getFadeShadowStyles(fadeShadowDials.extracts, { bottomFadeEnabled: false })
  const chaptersFadeShadowStyles = getFadeShadowStyles(fadeShadowDials.chapters)

  const refreshContentSnapshot = useCallback(async () => {
    const res = await fetch(`/projects/${projectId}/content-snapshot`)
    if (!res.ok) return
    const data = (await res.json()) as { chapters: Chapter[]; extractedItems: ExtractedItem[] }
    setLocalChapters(data.chapters)
    setLocalExtractedItems(data.extractedItems)
  }, [projectId])

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const { segmentTimeIndex, segmentById, segmentIdToIndex } = useMemo(() => {
    const segmentTimeIndex = localSegments
      .map((seg, i) => ({ startMs: seg.startMs, endMs: seg.endMs, id: seg.id, i }))
      .sort((a, b) => a.startMs - b.startMs)
    const segmentById = new Map(localSegments.map((seg) => [seg.id, seg]))
    const segmentIdToIndex = new Map(localSegments.map((seg, i) => [seg.id, i]))
    return { segmentTimeIndex, segmentById, segmentIdToIndex }
  }, [localSegments])

  const transcriptVirtualizer = useVirtualizer({
    count: localSegments.length,
    getScrollElement: () => transcriptScrollRef.current,
    estimateSize: () => 64,
    overscan: 10,
    measureElement: (el) => el.getBoundingClientRect().height,
  })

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
    const idAtMs = findSegmentIdAtMs(segmentTimeIndex, playbackFocusMs)
    if (idAtMs) {
      const fromTime = segmentById.get(idAtMs)
      if (fromTime) return fromTime
    }
    return localSegments.find((seg) => seg.id === selectedSegment?.id)
      ?? localSegments.at(-1)
      ?? null
  }, [localSegments, playbackFocusMs, selectedSegment?.id, segmentTimeIndex, segmentById])

  const currentChapter = useMemo(() => {
    if (localChapters.length === 0) return null
    return localChapters.find((chapter) => playbackFocusMs >= chapter.startMs && playbackFocusMs < chapter.endMs) ?? localChapters[0]
  }, [localChapters, playbackFocusMs])

  useEffect(() => {
    if (!activeSegmentId) return
    const index = segmentIdToIndex.get(activeSegmentId)
    if (index === undefined) return
    transcriptVirtualizer.scrollToIndex(index, { align: 'auto', behavior: 'smooth' })
  }, [activeSegmentId, segmentIdToIndex, transcriptVirtualizer])

  useEffect(() => {
    if (!currentPlaybackSegment) return
    const index = segmentIdToIndex.get(currentPlaybackSegment.id)
    if (index === undefined) return
    transcriptVirtualizer.scrollToIndex(index, { align: 'auto', behavior: 'smooth' })
  }, [currentPlaybackSegment?.id, segmentIdToIndex, transcriptVirtualizer])

  const playRange = useCallback((startMs: number, endMs: number, segmentId: string | null) => {
    const player = wavesurferRef.current
    if (!player) return
    lastTickRef.current = startMs
    setPlaybackMs(startMs)
    rangePlaybackStartRef.current = true
    if (endMs <= startMs) {
      player.setTime(startMs / 1000)
      player.play().catch(() => {
        rangePlaybackStartRef.current = false
      })
      return
    }
    setActiveRange({ startMs, endMs, segmentId })
    player.setTime(startMs / 1000)
    player.play().catch(() => {
      rangePlaybackStartRef.current = false
    })
    if (segmentId) {
      setHighlightedSegmentId(segmentId)
      setSelectedId(null)
    }
  }, [])

  const handlePlayerTimeUpdate = useCallback((currentTime: number) => {
    const ms = currentTime * 1000
    if (Math.abs(ms - lastTickRef.current) >= 250) {
      lastTickRef.current = ms
      setPlaybackMs(ms)
    }
    const player = wavesurferRef.current
    if (!player || !activeRange) return
    if (currentTime >= activeRange.endMs / 1000) {
      player.pause()
      const finishedId = activeRange.segmentId
      setActiveRange(null)
      setSelectedId(finishedId)
      setHighlightedSegmentId(null)
    }
  }, [activeRange])

  const handlePlaybackStart = useCallback(() => {
    if (rangePlaybackStartRef.current) {
      rangePlaybackStartRef.current = false
      return
    }
    setSelectedId(null)
    setHighlightedSegmentId(null)
  }, [])

  const handleSegmentClick = useCallback((seg: TranscriptSegment) => {
    playRange(seg.startMs, seg.endMs, seg.id)
    setSelectedId(seg.id)
    setHighlightedSegmentId(null)
  }, [playRange])

  const handleSegmentEdited = useCallback((segmentId: string, newText: string, newSpeaker: string | undefined) => {
    setLocalSegments((prev) =>
      prev.map((s) =>
        s.id === segmentId ? { ...s, text: newText, speaker: newSpeaker } : s,
      ),
    )
    startTransition(() => {
      router.refresh()
    })
  }, [router, startTransition])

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
    <ClipExportProvider value={canExportClips}>
    <div className="flex h-full min-h-0 flex-1 gap-1.5 overflow-hidden bg-app-bg max-md:flex-col max-md:gap-3 max-md:overflow-y-auto px-3 pb-3 pt-3 sm:gap-2 sm:px-4 sm:pb-4 sm:pt-4 xl:gap-2 xl:px-6 xl:pb-6 xl:pt-6">
      {/* LEFT COLUMN: Media + Chapters */}
      <aside className="flex w-sidebar min-w-0 shrink-[1.2] flex-col overflow-hidden scrollbar-dark max-md:h-[min(80dvh,640px)] max-md:w-full max-md:shrink-0">
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel border border-zinc-800 bg-surface-panel">
          <div className="shrink-0">
            <MediaDeck
              mediaKind={mediaKind}
              mediaSrc={mediaSrc}
              durationLabel={formatDuration(durationMs)}
              rangeLabel={formatTime(playbackMs)}
              waveform={waveform}
              playerDials={playerDials}
              onReady={(wavesurfer) => {
                wavesurferRef.current = wavesurfer
              }}
              onDestroy={() => {
                wavesurferRef.current = null
              }}
              onTimeUpdate={handlePlayerTimeUpdate}
              onPlay={handlePlaybackStart}
            />
          </div>

           <div className="flex-1 flex flex-col min-h-0 gap-0 pt-[8px] pr-[8px] pb-[8px] pl-[8px]">
             <div className="flex items-center justify-between gap-2 px-1">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.15em] text-text-muted">Chapters</h2>
              {canMutateProject && (
                <div className="shrink-0">
                  <GenerateChaptersButton
                    projectId={projectId}
                    initialCount={localChapters.length}
                    initialLatestCreatedAt={initialLatestChapterCreatedAt}
                    buttonDials={buttonDials.generateChapters}
                    onGenerationComplete={refreshContentSnapshot}
                  />
                </div>
              )}
            </div>
            <div className="relative flex-1 min-h-0">
              <div
                className="h-full min-h-0 overflow-y-auto pr-[0px] space-y-1 scrollbar-dark mt-[0px] pt-[8px] pb-[8px] pl-[0px]"
                style={{ WebkitMaskImage: chaptersFadeShadowStyles.maskImage, maskImage: chaptersFadeShadowStyles.maskImage }}
              >
                <ChaptersPanel
                  projectId={projectId}
                  chapters={localChapters}
                  currentChapter={currentChapter}
                  onChapterClick={handleChapterClick}
                />
              </div>
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: chaptersFadeShadowStyles.overlayBackground }}
              />
            </div>
          </div>
        </section>
      </aside>

      {/* MIDDLE COLUMN: Transcript (Flex-1) */}
      <section className="@container/transcript flex h-full min-h-0 min-w-[280px] flex-1 flex-col gap-0 overflow-hidden max-md:order-3 max-md:h-[75dvh] max-md:min-w-0 max-md:flex-none" id="project-transcript-panel">
        {/* Search Bar */}
        <div className="flex h-11 shrink-0 items-center justify-between gap-2 rounded-panel border border-zinc-800 bg-surface-panel px-3 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
            <Search className="h-4 w-4 shrink-0 text-text-muted" />
            <input
              id="project-transcript-search"
              type="search"
              placeholder="Search transcript..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full min-w-0 border-none bg-transparent py-1 text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            />
          </div>
          <div className="flex shrink-0 items-center gap-1 text-xs text-text-dim sm:gap-2">
            <span className="hidden tabular-nums sm:inline">
              {matchedSegmentIds.length > 0 ? `${safeMatchIndex + 1}/${matchedSegmentIds.length}` : normalizedQuery ? '0/0' : ''}
            </span>
            <button
              type="button"
              disabled={matchedSegmentIds.length === 0}
              onClick={handlePrevMatch}
              className="px-1 text-xs font-semibold text-text-muted hover:text-white disabled:opacity-30"
              aria-label="Previous match"
            >
              ↑
            </button>
            <button
              type="button"
              disabled={matchedSegmentIds.length === 0}
              onClick={handleNextMatch}
              className="px-1 text-xs font-semibold text-text-muted hover:text-white disabled:opacity-30"
              aria-label="Next match"
            >
              ↓
            </button>
            <span className="hidden w-11 min-w-[44px] max-w-[44px] select-none rounded-badge bg-zinc-800 px-1.5 py-0.5 text-center font-mono text-[10px] text-text-muted xl:inline">
              ⌘K
            </span>
          </div>
        </div>

        {/* Scrollable Transcript rows list (XU4dl) */}
        <div className="flex-1 mt-[8px] border border-border rounded-panel flex flex-col min-h-0 bg-surface-panel overflow-hidden">
          <div className="relative flex-1 min-h-0">
            <div
              ref={transcriptScrollRef}
              className="h-full min-h-0 overflow-y-auto p-3 pr-[4px] scrollbar-dark"
              style={{ WebkitMaskImage: transcriptFadeShadowStyles.maskImage, maskImage: transcriptFadeShadowStyles.maskImage }}
            >
              {localSegments.length === 0 ? (
                <div className="rounded-panel border border-dashed border-border-muted bg-surface-deep px-4 py-10 text-center text-sm text-text-dim">
                  No transcript yet. Start processing to generate searchable transcript segments.
                </div>
              ) : (
                <ol
                  className="relative w-full text-sm pb-[8px] pt-[8px]"
                  style={{ height: `${transcriptVirtualizer.getTotalSize()}px` }}
                >
                  {transcriptVirtualizer.getVirtualItems().map((virtualRow) => {
                    const seg = localSegments[virtualRow.index]
                    const isMatch = matchSet ? matchSet.has(seg.id) : true
                    const isActiveMatch = activeSegmentId === seg.id
                    const isSelected = selectedId === seg.id
                    const isHighlighted = highlightedSegmentId === seg.id
                    const isPlaying = activeRange?.segmentId === seg.id || (!selectedId && currentPlaybackSegment?.id === seg.id)
                    return (
                      <li
                        key={seg.id}
                        data-index={virtualRow.index}
                        ref={transcriptVirtualizer.measureElement}
                        className="pb-1"
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          transform: `translateY(${virtualRow.start}px)`,
                        }}
                      >
                        <TranscriptSegmentRow
                          seg={seg}
                          projectId={projectId}
                          isMatch={isMatch}
                          isActiveMatch={isActiveMatch}
                          isSelected={isSelected}
                          isHighlighted={isHighlighted}
                          isPlaying={isPlaying}
                          searchQuery={matchSet ? normalizedQuery : ''}
                          onSegmentClick={handleSegmentClick}
                          onSegmentEdited={handleSegmentEdited}
                          readOnly={readOnly}
                        />
                      </li>
                    )
                  })}
                </ol>
              )}
            </div>
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: transcriptFadeShadowStyles.overlayBackground }}
            />
          </div>
        </div>
      </section>

      {/* RIGHT COLUMN: Q&A / Extracts */}
      <aside className="@container/sidebar flex h-full w-sidebar min-w-0 shrink-[1.2] flex-col justify-center bg-app-bg max-md:order-2 max-md:h-[85dvh] max-md:w-full max-md:shrink-0">
        <div className="flex h-full flex-col gap-3 overflow-hidden rounded-panel border border-zinc-800 p-2 sm:gap-4 sm:p-2">
        {/* Tab switcher (fFcHn) */}
        <div className="grid grid-cols-2 gap-1 bg-surface-chapter border border-zinc-800 rounded-control p-1 h-11 shrink-0">
          <button
            type="button"
            onClick={() => setPanel('qa')}
            className={`rounded-control-sm text-xs font-semibold flex items-center justify-center transition-colors ${
              panel === 'qa' ? 'text-white bg-zinc-800' : 'text-text-muted hover:text-white'
            }`}
          >
            Q&A
          </button>
          <button
            type="button"
            onClick={() => setPanel('items')}
            className={`rounded-control-sm text-xs font-semibold flex items-center justify-center transition-colors ${
              panel === 'items' ? 'text-white bg-surface-row' : 'text-text-muted hover:text-white'
            }`}
          >
            Extracts
          </button>
        </div>

        {/* Selected tab content area — both panels stay mounted so an
            in-flight Q&A stream survives a tab switch. */}
        <div className="flex-1 min-h-0 flex flex-col">
          <div className={`min-h-0 flex-1 flex-col ${panel === 'qa' ? 'flex' : 'hidden'}`}>
            {canMutateProject && (
              <div className="shrink-0">
                <ClearQaHistoryButton projectId={projectId} buttonDials={buttonDials.clearQa} />
              </div>
            )}
            <AskQuestionPanel
              projectId={projectId}
              qaMessages={qaMessages}
              onCitationClick={handleCitationClick}
              showHeader={false}
              className="flex-1 min-h-0"
              fadeShadowStyles={qaFadeShadowStyles}
              citationDials={buttonDials.citation}
              readOnly={readOnly}
              canAskQuestions={canAskQuestions}
              localQa={localQa}
            />
          </div>
          <div className={`min-h-0 flex-1 flex-col ${panel === 'items' ? 'flex' : 'hidden'}`}>
            {canMutateProject && (
              <div className="shrink-0">
                <GenerateExtractedItemsButton
                  projectId={projectId}
                  initialCount={localExtractedItems.length}
                  initialLatestCreatedAt={initialLatestExtractedItemCreatedAt}
                  buttonDials={buttonDials.generateExtracts}
                  onGenerationComplete={refreshContentSnapshot}
                />
              </div>
            )}
            <div className="relative flex-1 min-h-0">
              <div
                className="h-full min-h-0 overflow-y-auto pt-[16px] pb-[0px] scrollbar-dark space-y-4 pr-[0px]"
                style={{ WebkitMaskImage: extractsFadeShadowStyles.maskImage, maskImage: extractsFadeShadowStyles.maskImage }}
              >
                <ItemsPanel
                  projectId={projectId}
                  extractedItems={localExtractedItems}
                  onCitationClick={handleCitationClick}
                  readOnly={readOnly}
                />
              </div>
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: extractsFadeShadowStyles.overlayBackground }}
              />
            </div>
          </div>
        </div>
        </div>
      </aside>
    </div>
    </ClipExportProvider>
  )
}

function MediaDeck({
  mediaKind,
  mediaSrc,
  rangeLabel,
  durationLabel,
  waveform,
  playerDials,
  onReady,
  onDestroy,
  onTimeUpdate,
  onPlay,
}: {
  mediaKind: MediaKind
  mediaSrc: string
  rangeLabel: string
  durationLabel: string
  waveform?: WaveformData
  playerDials: PlayerDials
  onReady: (wavesurfer: PlaybackController) => void
  onDestroy: () => void
  onTimeUpdate: (currentTime: number, duration: number) => void
  onPlay?: () => void
}) {
  if (mediaKind === 'video') {
    return (
        <div
          className="bg-transparent rounded-tr-[9999px]"
          style={{ padding: playerDials.spacing.deckPadding }}
        >
<WaveVideo
           url={mediaSrc}
           showVideo={true}
           hideTimeDisplay
           waveform={waveform}
           playerDials={playerDials}
           className="max-w-none"
           videoClassName="aspect-video max-h-[min(28vh,220px)] w-full rounded-control border border-border-strong bg-black object-contain"
           waveformClassName="w-full overflow-hidden rounded-control border border-border-strong bg-app-bg text-text-primary gap-[6px]"
           waveClassName="min-w-0"
           waveHeader={<PlaybackDockHeader rangeLabel={rangeLabel} durationLabel={durationLabel} />}
           onWaveSurferReady={onReady}
           onWaveSurferDestroy={onDestroy}
           onTimeUpdate={onTimeUpdate}
           onPlay={onPlay}
         />
      </div>
    )
  }

  return (
    <div className="bg-transparent" style={{ padding: playerDials.spacing.deckPadding }}>
      <WavePlayer
        src={mediaSrc}
        hideTimeDisplay
        waveform={waveform}
        playerDials={playerDials}
        waveHeader={<PlaybackDockHeader rangeLabel={rangeLabel} durationLabel={durationLabel} />}
        className="max-w-none"
        waveformClassName="w-full overflow-hidden rounded-control border border-border-strong bg-app-bg text-text-primary gap-[6px]"
        waveClassName="min-w-0"
        onWaveSurferReady={onReady}
        onWaveSurferDestroy={onDestroy}
        onTimeUpdate={onTimeUpdate}
        onPlay={onPlay}
      />
    </div>
  )
}

function PlaybackDockHeader({ rangeLabel, durationLabel }: { rangeLabel: string; durationLabel: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[10px] tabular-nums text-text-dim">
      <span className="uppercase tracking-[0.15em] text-text-dim">{rangeLabel}</span>
      <span>{durationLabel}</span>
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
  const [expandedId, setExpandedId] = useState<string | null>(null)

  if (chapters.length === 0) {
    return (
      <div className="rounded-panel border border-dashed border-border-muted bg-surface-deep px-3 py-6 text-xs text-center text-text-dim">
        No chapters yet. Click generate above.
      </div>
    )
  }

  return (
    <div className="space-y-1 pt-[8px] mt-[0px] mr-[0px] mb-[0px] ml-[0px]">
      {chapters.map((ch) => {
        const isActive = currentChapter?.id === ch.id
        const isExpanded = expandedId === ch.id
        return (
          <button
            key={ch.id}
            type="button"
            onClick={() => {
              setExpandedId(isExpanded ? null : ch.id)
              onChapterClick(ch)
            }}
            className={`w-full text-left rounded-md px-2.5 py-2 flex items-start gap-2 border transition-colors ${
              isActive && isExpanded
                ? 'bg-surface-selected border-neutral-700 border-[0.61px] pt-[8px]'
                : isActive
                  ? 'bg-surface-selected border-neutral-700 border-[0.61px]'
                  : isExpanded
                    ? 'bg-surface-raised border-neutral-700 border-[0.61px] pt-[8px]'
                    : 'bg-surface-chapter border-transparent hover:bg-surface-raised'
            }`}
          >
            <span className={`text-[11px] font-semibold tabular-nums pt-0.5 shrink-0 ${isActive ? 'text-accent' : 'text-text-muted'}`}>
              {formatTime(ch.startMs)}
            </span>
            <div className="min-w-0 flex-1">
              <h4 className={`text-xs leading-snug font-semibold truncate ${isActive || isExpanded ? 'text-white' : 'text-text-secondary'}`}>
                {ch.title}
              </h4>
              <div
                className="grid transition-all duration-200 ease-in-out"
                style={{ gridTemplateRows: isExpanded ? '1fr' : '0fr' }}
              >
                <div className="overflow-hidden">
                  <p className="text-[10px] leading-relaxed text-text-muted mt-1">
                    {ch.summary}
                  </p>
                </div>
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}

function itemActionBase(active: boolean) {
  return `flex items-center justify-center gap-1 rounded-control px-2 py-1 text-[10px] font-semibold border transition ${
    active
      ? 'bg-neutral-900 border-accent text-accent'
      : 'bg-neutral-900 border-zinc-800 text-text-muted hover:text-white hover:border-[#333333]'
  }`
}

function itemActionClass(active: boolean) {
  return `${itemActionBase(active)} min-w-0 w-full`
}

const ITEM_ACTION_GRID: Record<number, string> = { 0: 'hidden', 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }

function itemActionGridClass(count: number) {
  return ITEM_ACTION_GRID[count] ?? 'grid-cols-4'
}

function itemActionPillClass(active: boolean) {
  return `${itemActionBase(active)} shrink-0`
}

function ItemsPanel({
  projectId,
  extractedItems,
  onCitationClick,
  readOnly = false,
}: {
  projectId: string
  extractedItems: ExtractedItem[]
  onCitationClick: (startMs: number, endMs: number, segmentId: string) => void
  readOnly?: boolean
}) {
  const canExportClips = useCanExportClips()
  const [localOverrides, setLocalOverrides] = useState<Record<string, ReviewStatus>>({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const setReviewStatus = (itemId: string, nextStatus: ReviewStatus) => {
    setErrorMessage(null)
    setLocalOverrides((prev) => ({ ...prev, [itemId]: nextStatus }))
    startTransition(async () => {
      const result = await setExtractedItemReviewStatusAction(projectId, itemId, nextStatus)
      if (!result.success) {
        setLocalOverrides((prev) => {
          const copy = { ...prev }
          delete copy[itemId]
          return copy
        })
        setErrorMessage(result.error)
      }
    })
  }

  const toggleReviewStatus = (itemId: string, current: ReviewStatus, target: 'useful' | 'hidden') => {
    setReviewStatus(itemId, current === target ? 'pending' : target)
  }

  const visibleItems = readOnly
    ? extractedItems.filter((item) => item.reviewStatus !== 'hidden')
    : extractedItems

  if (visibleItems.length === 0) {
    return (
      <div className="rounded-panel border border-dashed border-border-muted bg-surface-deep px-4 py-8 text-xs text-center text-text-dim">
        {readOnly
          ? 'No visible extracted items are available for this demo.'
          : 'No extracted items yet. Click generate above.'}
      </div>
    )
  }

  return (
    <div className="space-y-3 pb-[4px]">
      {errorMessage && (
        <p className="text-xs text-red-400">{errorMessage}</p>
      )}
      {visibleItems.map((item) => {
        const status = localOverrides[item.id] ?? item.reviewStatus
        const primaryRange = item.citations.ranges[0]

        if (!readOnly && status === 'hidden') {
          return (
            <article
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-control border border-border-strong bg-surface-deep px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 rounded-full border border-zinc-800 bg-neutral-900 px-2 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-text-secondary">
                  {extractedItemTypeLabel[item.type]}
                </span>
                <span className="truncate text-xs text-text-dim line-through">{item.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setReviewStatus(item.id, 'pending')}
                className={itemActionPillClass(false)}
              >
                Unhide
              </button>
            </article>
          )
        }

        return (
          <article key={item.id} className="rounded-control border border-border-strong bg-surface-deep p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="rounded-full border border-zinc-800 bg-neutral-900 px-2 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-text-secondary">
                {extractedItemTypeLabel[item.type]}
              </span>
              <span className="text-xs tabular-nums text-accent">
                {formatTime(item.citations.ranges[0]?.startMs ?? item.timestamp)}
              </span>
            </div>
            <h2 className="mb-1 text-xs font-bold text-white">{item.title}</h2>
            <p className="text-pretty text-xs leading-relaxed text-text-secondary">{item.content}</p>
            <div className={`mt-2.5 grid gap-1.5 border-t border-border-subtle pt-2.5 ${itemActionGridClass((readOnly ? 0 : 2) + (primaryRange ? (canExportClips ? 2 : 1) : 0))}`}>
              {!readOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => toggleReviewStatus(item.id, status, 'useful')}
                    className={itemActionClass(status === 'useful')}
                    aria-label="Mark useful"
                  >
                    <ThumbsUp className="h-[10px] w-[10px] shrink-0" />
                    <span className="truncate">Useful</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleReviewStatus(item.id, status, 'hidden')}
                    className={itemActionClass(false)}
                    aria-label="Hide item"
                  >
                    <EyeOff className="h-[10px] w-[10px] shrink-0" />
                    <span className="truncate">Hide</span>
                  </button>
                </>
              )}
              {primaryRange && (
                <>
                  <button
                    type="button"
                    onClick={() => onCitationClick(primaryRange.startMs, primaryRange.endMs, primaryRange.segmentId)}
                    className={itemActionClass(false)}
                    title="Play source"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-[10px] w-[10px] shrink-0"><path d="M8 5v14l11-7z"/></svg>
                    <span className="truncate tabular-nums">{formatTime(primaryRange.startMs)}</span>
                  </button>
                  {canExportClips && (
                    <a
                      href={clipHref(projectId, primaryRange.startMs, primaryRange.endMs)}
                      download
                      className={itemActionClass(false)}
                      title="Download clip"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[10px] w-[10px] shrink-0"><circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><path d="M14.47 14.48 20 20"/><path d="M12 12l-3.88 3.88"/></svg>
                      <span className="truncate">Clip</span>
                    </a>
                  )}
                </>
              )}
            </div>
            {item.citations.ranges.slice(1).map((range, rangeIndex) => (
              <div key={`${range.segmentId}-${rangeIndex}`} className={`mt-1.5 grid gap-1.5 ${canExportClips ? 'grid-cols-2' : 'grid-cols-1'}`}>
                <button
                  type="button"
                  onClick={() => onCitationClick(range.startMs, range.endMs, range.segmentId)}
                  className={itemActionClass(false)}
                  title="Play source"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-[10px] w-[10px] shrink-0"><path d="M8 5v14l11-7z"/></svg>
                  <span className="truncate tabular-nums">{formatTime(range.startMs)}</span>
                </button>
                {canExportClips && (
                  <a
                    href={clipHref(projectId, range.startMs, range.endMs)}
                    download
                    className={itemActionClass(false)}
                    title="Download clip"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[10px] w-[10px] shrink-0"><circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><path d="M14.47 14.48 20 20"/><path d="M12 12l-3.88 3.88"/></svg>
                    <span className="truncate">Clip</span>
                  </a>
                )}
              </div>
            ))}
          </article>
        )
      })}
    </div>
  )
}
