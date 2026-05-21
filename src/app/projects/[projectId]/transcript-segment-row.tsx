'use client'

import { useState, useTransition } from 'react'
import type { TranscriptSegment } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'
import { updateTranscriptSegmentAction } from './actions'
import { Scissors, Pencil } from 'lucide-react'

interface TranscriptSegmentRowProps {
  seg: TranscriptSegment
  projectId: string
  isMatch: boolean
  isActiveMatch: boolean
  isSelected: boolean
  isHighlighted: boolean
  isPlaying: boolean
  highlightedText: React.ReactNode
  highlightedSpeaker: React.ReactNode | null
  onSegmentClick: (seg: TranscriptSegment) => void
  onSegmentEdited: (segmentId: string, newText: string, newSpeaker: string | undefined) => void
  refCallback?: (el: HTMLElement | null) => void
}

export function TranscriptSegmentRow({
  seg,
  projectId,
  isMatch,
  isActiveMatch,
  isSelected,
  isHighlighted,
  isPlaying,
  highlightedText,
  highlightedSpeaker,
  onSegmentClick,
  onSegmentEdited,
  refCallback,
}: TranscriptSegmentRowProps) {
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(seg.text)
  const [editSpeaker, setEditSpeaker] = useState(seg.speaker ?? '')
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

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
      <li
        ref={refCallback}
        className="flex gap-3 rounded-lg bg-[#111111] p-3 text-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 w-16 pt-0.5 text-right flex flex-col items-end gap-1">
          <span className="tabular-nums text-xs font-semibold text-[#ff6a1a]">
            {formatTime(seg.startMs)}
          </span>
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          {seg.speaker !== undefined && (
            <input
              type="text"
              value={editSpeaker}
              onChange={(e) => setEditSpeaker(e.target.value)}
              placeholder="Speaker (optional)"
              className="w-full rounded-md border border-[#222222] bg-[#121212] px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-300 placeholder-zinc-600 focus:border-[#ff6a1a] focus:outline-none focus:ring-1 focus:ring-[#ff6a1a] sm:w-48"
              disabled={pending}
            />
          )}
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="w-full rounded-md border border-[#222222] bg-[#121212] px-2 py-1.5 text-sm leading-relaxed text-zinc-100 focus:border-[#ff6a1a] focus:outline-none focus:ring-1 focus:ring-[#ff6a1a]"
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
              className="cursor-pointer rounded-md bg-[#ff6a1a] px-3 py-1 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              {pending ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              disabled={pending}
              className="cursor-pointer rounded-md border border-[#222222] bg-[#121212] px-3 py-1 text-xs text-zinc-400 hover:text-white"
            >
              Cancel
            </button>
            {error && <span className="text-xs text-red-400 ml-auto">{error}</span>}
          </div>
        </div>
      </li>
    )
  }

  return (
    <li
      ref={refCallback}
      onClick={() => onSegmentClick(seg)}
      className={`group flex items-center gap-3 rounded-[8px] p-2.5 cursor-pointer transition-colors duration-200 ${
        isRowActive
          ? 'bg-[#111111]'
          : 'bg-transparent hover:bg-[#111111]/40'
      } ${!isMatch ? 'opacity-40' : ''}`}
    >
      <div className="shrink-0 w-16 pt-0.5 text-right flex flex-col items-end gap-1.5">
        <span className={`tabular-nums text-[12px] font-semibold ${isRowActive ? 'text-[#ff6a1a]' : 'text-[#888888]'}`}>
          {formatTime(seg.startMs)}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        {seg.speaker && (
          <div className={`mb-1.5 text-xs font-semibold uppercase tracking-wider ${isRowActive ? 'text-[#707070]' : 'text-[#4d4d4d]'}`}>
            {highlightedSpeaker ?? seg.speaker}
          </div>
        )}
        <div className={`text-[14px] leading-relaxed transition-colors duration-200 ${isRowActive ? 'text-[#E0E0E0]' : 'text-[#AAAAAA]'}`}>
          {highlightedText}
        </div>
      </div>
      <div className={`shrink-0 self-center flex items-center gap-2 transition-all duration-200 ${isRowActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
        <a
          href={`/projects/${projectId}/clip?startMs=${seg.startMs}&endMs=${seg.endMs}`}
          download
          onClick={(e) => e.stopPropagation()}
          className={`rounded px-2.5 py-1 flex items-center gap-1 text-[10px] font-semibold transition ${
            isRowActive
              ? 'bg-[#1A100C] border border-[#331a0d] text-[#ff6a1a] hover:brightness-110'
              : 'bg-[#0A0A0A] border border-[#222222] text-[#888888] hover:text-white hover:border-[#333333]'
          }`}
          title="Download clip"
        >
          <Scissors className="h-[11px] w-[11px]" />
          Clip
        </a>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            handleEdit()
          }}
          className={`rounded px-2.5 py-1 flex items-center gap-1 text-[10px] font-semibold transition ${
            isRowActive
              ? 'bg-[#1A100C] border border-[#331a0d] text-[#ff6a1a] hover:brightness-110'
              : 'bg-[#0A0A0A] border border-[#222222] text-[#888888] hover:text-white hover:border-[#333333]'
          }`}
          aria-label="Edit segment"
        >
          <Pencil className="h-[11px] w-[11px]" />
          Edit
        </button>
      </div>
    </li>
  )
}
