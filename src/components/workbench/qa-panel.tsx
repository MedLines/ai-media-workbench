'use client'

import { useState } from 'react'
import type { QaMessage, SourceRange } from '@/lib/workbench/types'
import { QaMessageRow } from './qa-message'

interface QaPanelProps {
  messages: QaMessage[]
  onSelectRange?: (range: SourceRange) => void
}

export function QaPanel({ messages, onSelectRange }: QaPanelProps) {
  const [selectedRange, setSelectedRange] = useState<SourceRange | undefined>(
    undefined,
  )

  const handleSelectRange = (range: SourceRange) => {
    setSelectedRange(range)
    onSelectRange?.(range)
  }

  return (
    <section>
      <h2 className="text-lg font-medium text-zinc-800 dark:text-zinc-200">
        Q&A
      </h2>
      <div className="mt-4 flex flex-col gap-3">
        {messages.map((msg) => (
          <QaMessageRow
            key={msg.id}
            message={msg}
            onSelectRange={handleSelectRange}
          />
        ))}
      </div>
    </section>
  )
}