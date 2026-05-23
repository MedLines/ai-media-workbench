'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Eraser } from 'lucide-react'
import { clearQaHistoryAction } from './actions'
import type { ButtonDials } from './button-dials'

interface ClearQaHistoryButtonProps {
  projectId: string
  buttonDials: ButtonDials['clearQa']
}

export function ClearQaHistoryButton({ projectId, buttonDials }: ClearQaHistoryButtonProps) {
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
          className="w-full flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold transition-colors active:scale-[0.98]"
          style={{
            height: buttonDials.height,
            borderRadius: parseFloat(buttonDials.borderRadius) || 0,
            boxShadow: `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${buttonDials.borderColor}`,
            backgroundColor: buttonDials.bgColor,
            color: buttonDials.textColor,
            fontSize: buttonDials.fontSize,
            paddingLeft: 12,
            paddingRight: 12,
            '--hover-border-color': buttonDials.hoverBorderColor,
            '--hover-bg-color': buttonDials.hoverBgColor,
            '--hover-text-color': buttonDials.hoverTextColor,
          } as React.CSSProperties}
          onMouseEnter={(e) => {
            e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${buttonDials.hoverBorderColor}`
            e.currentTarget.style.backgroundColor = buttonDials.hoverBgColor
            e.currentTarget.style.color = buttonDials.hoverTextColor
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${buttonDials.borderColor}`
            e.currentTarget.style.backgroundColor = buttonDials.bgColor
            e.currentTarget.style.color = buttonDials.textColor
          }}
        >
          <Eraser className="h-3.5 w-3.5" />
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