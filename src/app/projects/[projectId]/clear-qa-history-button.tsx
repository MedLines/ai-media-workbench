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
      <div>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="w-full h-[35px] rounded-control border-2 border-[rgba(255,106,26,0)] bg-surface-row px-3 text-[10px] font-semibold text-text-danger transition-colors hover:border-accent hover:text-accent active:scale-[0.98] whitespace-nowrap flex items-center justify-center"
        >
          Clear Q&A history
        </button>
        {error && <p className="mt-1.5 text-[10px] text-red-400">{error}</p>}
      </div>
    )
  }

  return (
    <div>
      <div className="w-full h-[35px] rounded-control border border-border-danger bg-surface-raised px-3 flex items-center justify-center gap-2">
        <span className="text-[10px] font-semibold text-red-400">
          Clear all history?
        </span>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isPending}
          className="text-[10px] font-bold text-[#fecaca] hover:text-white disabled:opacity-50"
        >
          {isPending ? 'Clearing...' : 'Yes'}
        </button>
        <button
          type="button"
          onClick={() => { setConfirming(false); setError(null) }}
          disabled={isPending}
          className="text-[10px] font-semibold text-text-muted hover:text-white"
        >
          No
        </button>
      </div>
      {error && <p className="mt-1.5 text-[10px] text-red-400">{error}</p>}
    </div>
  )
}