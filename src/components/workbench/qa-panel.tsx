import type { QaMessage, SourceRange } from '@/lib/workbench/types'
import { QaMessageRow } from './qa-message'

interface QaPanelProps {
  messages: QaMessage[]
  onSelectRange?: (range: SourceRange) => void
}

const noop = () => {}

export function QaPanel({ messages, onSelectRange }: QaPanelProps) {
  const handleSelectRange = onSelectRange ?? noop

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