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
        className={`flex flex-col gap-1 rounded px-1 -mx-1 ${isSelected ? 'bg-blue-50 outline outline-1 outline-blue-300' : 'bg-white outline outline-1 outline-blue-200'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          <span className="tabular-nums shrink-0 text-gray-400">
            {formatTime(seg.startMs)} – {formatTime(seg.endMs)}
          </span>
          <button
            type="button"
            onClick={handleSave}
            disabled={pending}
            className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            {pending ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={pending}
            className="text-xs border rounded px-2 py-0.5 hover:bg-gray-50 cursor-pointer"
          >
            Cancel
          </button>
        </div>
        {seg.speaker !== undefined && (
          <input
            type="text"
            value={editSpeaker}
            onChange={(e) => setEditSpeaker(e.target.value)}
            placeholder="Speaker (optional)"
            className="border rounded px-2 py-1 text-sm w-48"
            disabled={pending}
          />
        )}
        <textarea
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          className="border rounded px-2 py-1 text-sm w-full"
          rows={2}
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
        {error && <span className="text-xs text-red-600">{error}</span>}
      </li>
    )
  }

  return (
    <li
      ref={refCallback}
      onClick={() => onSegmentClick(seg)}
      className={`group flex gap-2 cursor-pointer rounded px-1 -mx-1 ${
        isSelected
          ? 'bg-blue-50 outline outline-1 outline-blue-300'
          : isHighlighted
            ? 'bg-yellow-50 outline outline-1 outline-yellow-300'
            : isPlaying
              ? 'bg-green-50 outline outline-1 outline-green-400'
              : isActiveMatch
                ? 'bg-yellow-50 outline outline-1 outline-yellow-400'
                : isMatch
                  ? 'hover:bg-gray-50'
                  : 'opacity-50 hover:bg-gray-50'
      }`}
    >
      <span className="tabular-nums shrink-0 text-gray-400">
        {formatTime(seg.startMs)} – {formatTime(seg.endMs)}
      </span>
      <a
        href={`/projects/${projectId}/clip?startMs=${seg.startMs}&endMs=${seg.endMs}`}
        download
        onClick={(e) => e.stopPropagation()}
        className="text-gray-300 hover:text-gray-600 text-xs shrink-0"
        aria-label={`Download clip ${formatTime(seg.startMs)} – ${formatTime(seg.endMs)}`}
      >
        ⬇
      </a>
      {seg.speaker && (
        <span className={`shrink-0 ${isMatch ? 'text-blue-600' : 'text-blue-300'}`}>
          {highlightedSpeaker}:
        </span>
      )}
      <span>{highlightedText}</span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          handleEdit()
        }}
        className="opacity-0 group-hover:opacity-100 text-xs text-gray-400 hover:text-gray-700 shrink-0 cursor-pointer ml-auto"
        aria-label="Edit segment"
      >
        ✎
      </button>
    </li>
  )
}