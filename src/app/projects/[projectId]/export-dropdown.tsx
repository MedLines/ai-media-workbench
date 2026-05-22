'use client'

import { useState, useRef, useEffect } from 'react'
import { ChevronDown, Download, FileText, BookOpen } from 'lucide-react'

interface ExportDropdownProps {
  projectId: string
  hasTranscript: boolean
}

export function ExportDropdown({ projectId, hasTranscript }: ExportDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  return (
    <div className="relative inline-block text-left rounded-dropdown" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex h-7 items-center justify-center gap-1.5 rounded-control border border-border bg-surface-raised px-3.5 text-xs font-medium text-text-button transition-colors hover:border-accent hover:text-accent active:scale-[0.98]"
      >
        <span>Export</span>
        <ChevronDown className={`h-3 w-3 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-1.5 w-48 origin-top-right rounded-panel border border-border bg-surface p-1.5 shadow-dropdown outline-none animate-in fade-in-50 slide-in-from-top-1 duration-100">
          <div className="py-0.5 space-y-0.5">
            {hasTranscript && (
              <>
                <a
                  href={`/projects/${projectId}/transcript?format=txt`}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-text-secondary" />
                  <span>Transcript (.txt)</span>
                </a>
                <a
                  href={`/projects/${projectId}/transcript?format=md`}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-accent" />
                  <span>Transcript (.md)</span>
                </a>
              </>
            )}
            <a
              href={`/projects/${projectId}/report`}
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#a5a5a5] hover:bg-[#151515] hover:text-[#f5f5f5] transition-colors"
            >
              <BookOpen className="h-3.5 w-3.5 text-accent" />
              <span>Full Report (.md)</span>
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
