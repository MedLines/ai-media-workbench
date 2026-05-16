'use client'

import { useState } from 'react'
import { deleteProjectAction } from './actions'

interface DeleteProjectButtonProps {
  projectId: string
  projectTitle: string
}

export function DeleteProjectButton({ projectId, projectTitle }: DeleteProjectButtonProps) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function handleConfirm() {
    setDeleting(true)
    deleteProjectAction(projectId)
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="w-full rounded-md border border-red-500/20 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/20"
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
          className="flex-1 rounded-md border border-red-500/20 bg-red-500/20 px-4 py-2 text-sm font-medium text-red-300 hover:bg-red-500/30 disabled:opacity-50"
        >
          {deleting ? 'Deleting...' : 'Confirm'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={deleting}
          className="flex-1 rounded-md border border-white/10 bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-700"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}