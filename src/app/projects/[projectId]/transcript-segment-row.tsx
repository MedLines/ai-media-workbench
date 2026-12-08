'use client'

import React, { useMemo, useState, useTransition } from 'react'
import type { TranscriptSegment } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'
import { updateTranscriptSegmentAction } from './actions'
import { Scissors, Pencil, Play } from 'lucide-react'
import { useCanExportClips } from './clip-export-context'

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
      <mark key={key++} className="rounded bg-accent px-0.5 text-primary-foreground font-medium">
        {text.slice(matchIndex, matchIndex + query.length)}
      </mark>,
    )
    lastIndex = matchIndex + query.length
    matchIndex = lowerText.indexOf(query, lastIndex)
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }
  return parts.length > 0 ? <>{parts}</> : text
}

interface TranscriptSegmentRowProps {
  seg: TranscriptSegment
  projectId: string
  isMatch: boolean
  isActiveMatch: boolean
  isSelected: boolean
  isHighlighted: boolean
  isPlaying: boolean
  searchQuery: string
  onSegmentClick: (seg: TranscriptSegment) => void
  onSegmentEdited: (segmentId: string, newText: string, newSpeaker: string | undefined) => void
  readOnly?: boolean
}

export const TranscriptSegmentRow = React.memo(function TranscriptSegmentRow({
  seg,
  projectId,
  isMatch,
  isActiveMatch,
  isSelected,
  isHighlighted,
  isPlaying,
  searchQuery,
  onSegmentClick,
  onSegmentEdited,
  readOnly = false,
}: TranscriptSegmentRowProps) {
  const canExportClips = useCanExportClips()
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(seg.text)
  const [editSpeaker, setEditSpeaker] = useState(seg.speaker ?? '')
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const highlightedText = useMemo(
    () => (searchQuery ? highlightMatches(seg.text, searchQuery) : seg.text),
    [seg.text, searchQuery],
  )
  const highlightedSpeaker = useMemo(
    () => (searchQuery && seg.speaker ? highlightMatches(seg.speaker, searchQuery) : null),
    [seg.speaker, searchQuery],
  )

  function handleEdit() {
    setEditText(seg.text)
    setEditSpeaker(seg.speaker ?? '')
    setError(null)
    setEditing(true)
  }

  function handleCancel() {
    setEditing(false)
    setError(null)
  }

  function handleSave() {
    const trimmed = editText.trim()
    if (!trimmed) {
      setError('Text cannot be empty')
      return
    }
    startTransition(async () => {
      const result = await updateTranscriptSegmentAction(seg.id, projectId, trimmed, editSpeaker.trim() || null)
      if (result.success) {
        onSegmentEdited(seg.id, trimmed, editSpeaker.trim() || undefined)
        setEditing(false)
        setError(null)
      } else {
        setError(result.error)
      }
    })
  }

  const isRowActive = isSelected || isHighlighted || isPlaying || isActiveMatch

  if (editing) {
    return (
      <div
        role="listitem"
        className="flex gap-3 rounded-lg bg-surface-active p-3 text-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="shrink-0 tabular-nums text-xs font-semibold text-accent">
          {formatTime(seg.startMs)}
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          {seg.speaker !== undefined && (
            <input
              type="text"
              value={editSpeaker}
              onChange={(e) => setEditSpeaker(e.target.value)}
              placeholder="Speaker (optional)"
              className="w-full rounded-md border border-border bg-surface-raised px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-300 placeholder-zinc-600 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent sm:w-48"
              disabled={pending}
            />
          )}
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="w-full rounded-md border border-border bg-surface-raised px-2 py-1.5 text-sm leading-relaxed text-zinc-100 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            rows={3}
            disabled={pending}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSave()
              }
              if (e.key === 'Escape') {
                handleCancel()
              }
            }}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={pending}
              className="cursor-pointer rounded-md bg-accent px-3 py-1 text-xs font-semibold text-white hover:border-zinc-600 hover:bg-surface-panel disabled:opacity-50"
            >
              {pending ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              disabled={pending}
              className="cursor-pointer rounded-md border border-border bg-surface-raised px-3 py-1 text-xs text-zinc-400 hover:text-white"
            >
              Cancel
            </button>
            {error && <span className="text-xs text-red-400 ml-auto">{error}</span>}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      role="listitem"
      onClick={() => onSegmentClick(seg)}
      className={`group flex cursor-pointer items-start gap-2 rounded-control px-3 py-2 transition-colors @[520px]/transcript:items-center @[520px]/transcript:gap-3 @[520px]/transcript:px-4 ${
        isRowActive
          ? 'bg-surface-selected'
          : 'bg-transparent hover:bg-surface-hover'
      } ${!isMatch ? 'opacity-40' : ''}`}
    >
      <span className={`flex shrink-0 items-center gap-1 tabular-nums text-[12px] font-semibold ${isRowActive ? 'text-accent' : 'text-text-muted'}`}>
        <Play className="h-[10px] w-[10px] opacity-60" />
        {formatTime(seg.startMs)}
      </span>
      <div className="min-w-0 flex-1">
        {seg.speaker && (
          <div className={`mb-1 text-xs font-semibold uppercase tracking-wider @[520px]/transcript:mb-1.5 ${isRowActive ? 'text-text-dim' : 'text-[#4d4d4d]'}`}>
            {highlightedSpeaker ?? seg.speaker}
          </div>
        )}
        <div className={`text-[13px] leading-relaxed transition-colors duration-200 @[520px]/transcript:text-[14px] ${isRowActive ? 'text-[#E0E0E0]' : 'text-text-secondary'}`}>
          {highlightedText}
        </div>
      </div>
      <div className={`flex shrink-0 items-center gap-1 self-start transition-all duration-200 @[520px]/transcript:gap-2 @[520px]/transcript:self-center ${isRowActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
        {canExportClips && (
          <a
            href={`/projects/${projectId}/clip?startMs=${seg.startMs}&endMs=${seg.endMs}`}
            download
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 rounded-[8px] border border-neutral-900 bg-stone-950 px-2 py-1 text-[10px] font-semibold text-zinc-50 transition hover:border-transparent hover:bg-surface-panel hover:text-primary @[520px]/transcript:px-2.5"
            title="Download clip"
          >
            <Scissors className="h-[11px] w-[11px] text-inherit" />
            <span className="hidden @[520px]/transcript:inline">Clip</span>
          </a>
        )}
        {!readOnly && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              handleEdit()
            }}
            className="flex items-center gap-1 rounded-[8px] border border-neutral-900 bg-stone-950 px-2 py-1 text-[10px] font-semibold text-zinc-50 transition hover:border-transparent hover:bg-surface-panel hover:text-primary @[520px]/transcript:px-2.5"
            aria-label="Edit segment"
          >
            <Pencil className="h-[11px] w-[11px] text-inherit" />
            <span className="hidden @[520px]/transcript:inline">Edit</span>
          </button>
        )}
      </div>
    </div>
  )
})
