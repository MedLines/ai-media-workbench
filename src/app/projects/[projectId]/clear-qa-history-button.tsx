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
          className="w-full h-[35px] rounded-[8px] border border-[#7c2929] bg-[#121212] px-3 text-[10px] font-semibold text-[#f87171] transition-colors hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.98] whitespace-nowrap flex items-center justify-center"
        >
          Clear Q&A history
        </button>
        {error && <p className="mt-1.5 text-[10px] text-red-400">{error}</p>}
      </div>
    )
  }

  return (
    <div>
      <div className="w-full h-[35px] rounded-[8px] border border-[#7c2929] bg-[#121212] px-3 flex items-center justify-center gap-2">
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
          className="text-[10px] font-semibold text-[#888888] hover:text-white"
        >
          No
        </button>
      </div>
      {error && <p className="mt-1.5 text-[10px] text-red-400">{error}</p>}
    </div>
  )
}