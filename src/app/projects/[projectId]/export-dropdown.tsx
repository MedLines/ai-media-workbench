'use client'

import { useState, useRef, useEffect } from 'react'
import { ChevronDown, Download, FileText, BookOpen } from 'lucide-react'
import type { ButtonDials } from './button-dials'

interface ExportDropdownProps {
  projectId: string
  hasTranscript: boolean
  buttonDials: ButtonDials['exportBtn']
}

export function ExportDropdown({ projectId, hasTranscript, buttonDials }: ExportDropdownProps) {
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
          className="inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
          style={{
            height: buttonDials.height,
            borderRadius: parseFloat(buttonDials.borderRadius) || 0,
            boxShadow: `0 0 0 ${parseFloat(buttonDials.borderWidth) || 0}px ${buttonDials.borderColor}`,
            backgroundColor: buttonDials.bgColor,
            color: buttonDials.textColor,
            fontSize: buttonDials.fontSize,
            paddingLeft: 14,
            paddingRight: 14,
          }}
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
        <Download className="h-3.5 w-3.5" />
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
                <a
                  href={`/projects/${projectId}/transcript?format=srt`}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-text-secondary" />
                  <span>Subtitles (.srt)</span>
                </a>
                <a
                  href={`/projects/${projectId}/transcript?format=vtt`}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-text-secondary" />
                  <span>Subtitles (.vtt)</span>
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
