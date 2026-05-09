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
        className="text-xs text-red-600 hover:underline"
      >
        Delete project
      </button>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-red-600">
        Delete &ldquo;{projectTitle}&rdquo;?
      </span>
      <button
        type="button"
        onClick={handleConfirm}
        disabled={deleting}
        className="text-xs text-red-600 hover:underline disabled:opacity-50"
      >
        {deleting ? 'Deleting...' : 'Confirm'}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        disabled={deleting}
        className="text-xs text-gray-500 hover:underline"
      >
        Cancel
      </button>
    </div>
  )
}