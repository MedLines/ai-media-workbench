'use client'

import { useState } from 'react'
import { deleteProjectAction } from './actions'

interface DeleteProjectButtonProps {
  projectId: string
  projectTitle: string
  compact?: boolean
}

export function DeleteProjectButton({ projectId, projectTitle, compact = false }: DeleteProjectButtonProps) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function handleConfirm() {
    setDeleting(true)
    deleteProjectAction(projectId)
  }

  if (compact) {
    if (!confirming) {
      return (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex h-7 items-center justify-center gap-1.5 rounded-[8px] border border-[#7c2929] bg-[#1a0a0a] px-3.5 text-xs font-medium text-[#f87171] transition-colors hover:bg-[#3a1010] active:scale-[0.98]"
        >
          {deleting ? 'Deleting...' : 'Delete'}
        </button>
      )
    }
    return (
      <div className="flex items-center gap-2">
        <span className="text-[10px] text-red-400 truncate max-w-[160px]">{projectTitle}</span>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={deleting}
          className="inline-flex h-7 items-center justify-center rounded-[8px] border border-[#7c2929] bg-[#5a1919] px-3 text-xs font-medium text-[#fecaca] transition-colors hover:bg-[#6f1f1f] active:scale-[0.96] disabled:opacity-50"
        >
          {deleting ? '...' : 'Yes'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={deleting}
          className="inline-flex h-7 items-center justify-center rounded-[8px] border border-[#222222] bg-[#121212] px-3 text-xs font-medium text-[#c5c5c5] transition-colors hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96]"
        >
          No
        </button>
      </div>
    )
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="w-full rounded-[14px] border border-[#7c2929] bg-[#3a1010] px-4 py-2.5 text-sm font-medium text-[#f87171] transition-[border-color,background-color] duration-150 hover:bg-[#4b1515] active:scale-[0.96]"
      >
        Delete project
      </button>
    )
  }

  return (
    <div className="space-y-2">
      <span className="block text-sm text-red-400">
        Delete &ldquo;{projectTitle}&rdquo;?
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={deleting}
          className="flex-1 rounded-[14px] border border-[#7c2929] bg-[#5a1919] px-4 py-2 text-sm font-medium text-[#fecaca] transition-[border-color,background-color] duration-150 hover:bg-[#6f1f1f] active:scale-[0.96] disabled:opacity-50"
        >
          {deleting ? 'Deleting...' : 'Confirm'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={deleting}
          className="flex-1 rounded-[14px] border border-[#303236] bg-[#151515] px-4 py-2 text-sm font-medium text-[#d0d0d0] transition-[border-color,color] duration-150 hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96]"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
