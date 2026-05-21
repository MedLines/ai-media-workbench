'use client'

import { useState, useEffect } from 'react'

interface StaleContentBannerProps {
  projectId: string
  hasMediaWithTranscript: boolean
}

export function StaleContentBanner({
  projectId,
  hasMediaWithTranscript,
}: StaleContentBannerProps) {
  const [dismissed, setDismissed] = useState(true)

  useEffect(() => {
    const isDismissed = localStorage.getItem(`dismissed-stale-banner-${projectId}`) === 'true'
    if (isDismissed !== dismissed) {
      const handle = setTimeout(() => {
        setDismissed(isDismissed)
      }, 0)
      return () => clearTimeout(handle)
    }
  }, [projectId, dismissed])

  const handleDismiss = () => {
    localStorage.setItem(`dismissed-stale-banner-${projectId}`, 'true')
    setDismissed(true)
  }

  const handleReviewClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    const el = document.getElementById('project-transcript-panel')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  if (dismissed) return null

  return (
    <div className="relative mb-6 flex flex-col gap-3 rounded-[18px] border border-[#7c5a1e] bg-[#5b4c39] px-4 py-4 pr-10 text-sm text-amber-100 sm:flex-row sm:items-center sm:justify-between sm:px-[18px] sm:pr-12">
      <div>
        <p className="font-medium text-amber-400">Generated content may be outdated.</p>
        <p className="text-pretty text-[#f4cf72]">
          Transcript edits happened after some items, chapters, or answers were generated. Regenerate outputs for best accuracy.
        </p>
      </div>
      {hasMediaWithTranscript && (
        <a
          href="#project-transcript-panel"
          onClick={handleReviewClick}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-[#303236] bg-[#171717] px-4 text-sm font-medium text-[#d8d8d8] transition-[border-color,color] duration-150 hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.96]"
        >
          Review changes
        </a>
      )}
      <button
        type="button"
        onClick={handleDismiss}
        className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-full text-amber-400/50 transition-colors hover:bg-amber-900/40 hover:text-amber-300"
        aria-label="Dismiss"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M1 1l12 12M13 1L1 13" />
        </svg>
      </button>
    </div>
  )
}
