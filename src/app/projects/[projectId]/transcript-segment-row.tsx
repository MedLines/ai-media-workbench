'use client'

import { useState, useTransition } from 'react'
import type { TranscriptSegment } from '@/lib/workbench/types'
import { formatTime } from '@/lib/workbench/format-time'
import { updateTranscriptSegmentAction } from './actions'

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

  if (editing) {
    return (
      <li
        ref={refCallback}
        className={`flex gap-4 rounded-[16px] border p-4 ${isSelected ? 'border-[#8a6e1a] bg-[#4a3a06]' : 'border-[#2a2a2a] bg-[#161616]'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 w-24 pt-0.5 text-right flex flex-col items-end gap-1.5">
          <span className="tabular-nums text-xs text-[#8f8f8f]">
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
              className="w-full rounded-md border border-white/10 bg-zinc-950 px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-zinc-300 placeholder-zinc-600 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20 sm:w-48"
              disabled={pending}
            />
          )}
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="w-full rounded-md border border-white/10 bg-zinc-950 px-2 py-1.5 text-sm leading-relaxed text-zinc-100 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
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
              className="cursor-pointer rounded-md border border-white/10 bg-zinc-800 px-3 py-1 text-xs font-medium text-zinc-100 hover:bg-zinc-700 disabled:opacity-50"
            >
              {pending ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              disabled={pending}
              className="cursor-pointer rounded-md border border-transparent px-3 py-1 text-xs text-zinc-400 hover:bg-white/5"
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
      className={`group flex gap-4 rounded-[16px] border p-4 cursor-pointer transition-[border-color,background-color,opacity] duration-150 ease-out ${
        isSelected
          ? 'border-[#8a6e1a] bg-[#4a3a06]'
          : isHighlighted
            ? 'border-[#8a6e1a] bg-[#4a3a06]'
            : isPlaying
              ? 'border-[#0b5a40] bg-[#072519]'
              : isActiveMatch
                ? 'border-[#8a6e1a] bg-[#4a3a06]'
                : isMatch
                  ? 'border-[#2a2a2a] bg-[#161616] hover:border-[#3a3a3a]'
                  : 'border-[#111111] bg-[#000000] opacity-45 hover:border-[#2a2a2a]'
      }`}
    >
      <div className="shrink-0 w-24 pt-0.5 text-right flex flex-col items-end gap-1.5">
        <span className="tabular-nums text-xs text-[#8f8f8f]">
          {formatTime(seg.startMs)}
        </span>
        <div className="opacity-0 group-hover:opacity-100 flex gap-1 transition-opacity mt-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              handleEdit()
            }}
            className="rounded bg-[#111111] px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[#8f8f8f] transition-colors hover:bg-[#1a1a1a] hover:text-[#d8d8d8]"
            aria-label="Edit segment"
          >
            Edit
          </button>
          <a
            href={`/projects/${projectId}/clip?startMs=${seg.startMs}&endMs=${seg.endMs}`}
            download
            onClick={(e) => e.stopPropagation()}
            className="rounded bg-[#111111] px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[#8f8f8f] transition-colors hover:bg-[#1a1a1a] hover:text-[#d8d8d8] text-center"
            title="Download clip"
          >
            Clip
          </a>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        {seg.speaker && (
          <div className={`mb-0.5 text-[11px] font-medium uppercase tracking-wider ${isMatch ? 'text-[#8f8f8f]' : 'text-[#5c5c5c]'}`}>
            {highlightedSpeaker}
          </div>
        )}
        <div className="text-sm leading-relaxed text-[#f5f5f5]">{highlightedText}</div>
      </div>
    </li>
  )
}
