'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { clearQaHistoryAction } from './actions'

interface ClearQaHistoryButtonProps {
  projectId: string
}

export function ClearQaHistoryButton({ projectId }: ClearQaHistoryButtonProps) {
  const [confirming, setConfirming] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  function handleConfirm() {
    setError(null)
    startTransition(async () => {
      const result = await clearQaHistoryAction(projectId)
      if (result.success) {
        setConfirming(false)
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-xs text-red-600 hover:underline"
      >
        Clear Q&A history
      </button>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-red-600">
        Clear all Q&A history?
      </span>
      <button
        type="button"
        onClick={handleConfirm}
        disabled={isPending}
        className="text-xs text-red-600 hover:underline disabled:opacity-50"
      >
        {isPending ? 'Clearing...' : 'Confirm'}
      </button>
      <button
        type="button"
        onClick={() => { setConfirming(false); setError(null) }}
        disabled={isPending}
        className="text-xs text-gray-500 hover:underline"
      >
        Cancel
      </button>
      {error && (
        <span className="text-xs text-red-600">{error}</span>
      )}
    </div>
  )
}