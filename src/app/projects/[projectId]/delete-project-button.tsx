'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteProjectAction } from './actions'
import type { ButtonDials } from './button-dials'

interface DeleteProjectButtonProps {
  projectId: string
  projectTitle: string
  compact?: boolean
  buttonDials?: ButtonDials['deleteProject']
}

export function DeleteProjectButton({ projectId, projectTitle, compact = false, buttonDials }: DeleteProjectButtonProps) {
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
          className="inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
          style={{
            height: buttonDials?.height ?? 28,
            borderRadius: parseFloat(buttonDials?.borderRadius ?? '6') || 0,
            boxShadow: `0 0 0 ${parseFloat(buttonDials?.borderWidth ?? '1') || 0}px ${buttonDials?.borderColor ?? '#7f1d1d'}`,
            backgroundColor: buttonDials?.bgColor ?? '#450a0a',
            color: buttonDials?.textColor ?? '#fca5a5',
            fontSize: buttonDials?.fontSize ?? 12,
            paddingLeft: 14,
            paddingRight: 14,
          }}
          onMouseEnter={buttonDials ? (e) => {
            e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${buttonDials.hoverBorderColor}`
            e.currentTarget.style.backgroundColor = buttonDials.hoverBgColor
            e.currentTarget.style.color = buttonDials.hoverTextColor
          } : undefined}
          onMouseLeave={buttonDials ? (e) => {
            e.currentTarget.style.boxShadow = `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${buttonDials.borderColor}`
            e.currentTarget.style.backgroundColor = buttonDials.bgColor
            e.currentTarget.style.color = buttonDials.textColor
          } : undefined}
        >
          {deleting ? 'Deleting...' : <><Trash2 className="h-3.5 w-3.5" />Delete</>}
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
          className="inline-flex h-7 items-center justify-center rounded-control border border-border-danger bg-surface-danger-active px-3 text-xs font-medium text-[#fecaca] transition-colors hover:bg-[#6f1f1f] active:scale-[0.96] disabled:opacity-50"
        >
          {deleting ? '...' : 'Yes'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={deleting}
          className="inline-flex h-7 items-center justify-center rounded-control border border-border bg-surface-raised px-3 text-xs font-medium text-text-button transition-colors hover:border-accent hover:text-accent active:scale-[0.96]"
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
        className="w-full rounded-[8px] border border-border-danger bg-surface-danger-hover px-4 py-2.5 text-sm font-medium text-text-danger transition-[border-color,background-color] duration-150 hover:bg-[#4b1515] active:scale-[0.96]"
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
          className="flex-1 rounded-panel border border-border-danger bg-surface-danger-active px-4 py-2 text-sm font-medium text-[#fecaca] transition-[border-color,background-color] duration-150 hover:bg-[#6f1f1f] active:scale-[0.96] disabled:opacity-50"
        >
          {deleting ? 'Deleting...' : 'Confirm'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={deleting}
          className="flex-1 rounded-panel border border-border-muted bg-surface-hover px-4 py-2 text-sm font-medium text-text-button transition-[border-color,color] duration-150 hover:border-accent hover:text-accent active:scale-[0.96]"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
