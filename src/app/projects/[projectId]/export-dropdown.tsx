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
    <div className="relative inline-block text-left rounded-[32px]" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex h-7 items-center justify-center gap-1.5 rounded-[8px] border border-[#222222] bg-[#121212] px-3.5 text-xs font-medium text-[#c5c5c5] transition-colors hover:border-[#ff6a1a] hover:text-[#ff6a1a] active:scale-[0.98]"
      >
        <span>Export</span>
        <ChevronDown className={`h-3 w-3 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-1.5 w-48 origin-top-right rounded-xl border border-[#222222] bg-[#0C0C0C] p-1.5 shadow-[0_12px_24px_rgba(0,0,0,0.85)] outline-none animate-in fade-in-50 slide-in-from-top-1 duration-100">
          <div className="py-0.5 space-y-0.5">
            {hasTranscript && (
              <>
                <a
                  href={`/projects/${projectId}/transcript?format=txt`}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#a5a5a5] hover:bg-[#151515] hover:text-[#f5f5f5] transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-[#a5a5a5]" />
                  <span>Transcript (.txt)</span>
                </a>
                <a
                  href={`/projects/${projectId}/transcript?format=md`}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#a5a5a5] hover:bg-[#151515] hover:text-[#f5f5f5] transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-[#ff6a1a]" />
                  <span>Transcript (.md)</span>
                </a>
              </>
            )}
            <a
              href={`/projects/${projectId}/report`}
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#a5a5a5] hover:bg-[#151515] hover:text-[#f5f5f5] transition-colors"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#ff6a1a]" />
              <span>Full Report (.md)</span>
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
