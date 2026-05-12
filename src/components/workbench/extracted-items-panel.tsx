'use client'

import { useState, useTransition } from 'react'
import type { ExtractedItem, ReviewStatus, SourceRange } from '@/lib/workbench/types'
import { ReviewItemCard } from './review-item-card'
import { setExtractedItemReviewStatus } from '@/app/demo/actions'

interface ExtractedItemsPanelProps {
  items: ExtractedItem[]
  onSelectRange: (range: SourceRange) => void
}

export function ExtractedItemsPanel({
  items,
  onSelectRange,
}: ExtractedItemsPanelProps) {
  const [localOverrides, setLocalOverrides] = useState<Record<string, ReviewStatus>>({})
  const [, startTransition] = useTransition()

  const handleStatus = (id: string, status: ReviewStatus) => {
    setLocalOverrides((prev) => ({ ...prev, [id]: status }))
    startTransition(() => setExtractedItemReviewStatus(id, status))
  }

  const keyMoments = items.filter((item) => item.type === 'key_moment')
  const other = items.filter((item) => item.type !== 'key_moment')

  return (
    <section>
      <h2 className="text-lg font-medium text-zinc-800 dark:text-zinc-200">
        Extracted Items
      </h2>
      {keyMoments.length > 0 && (
        <div className="mt-4 flex flex-col gap-3">
          <h3 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            Key moments
          </h3>
          {keyMoments.map((item) => (
            <ReviewItemCard
              key={item.id}
              item={item}
              status={localOverrides[item.id] ?? item.reviewStatus}
              onStatusChange={(status) => handleStatus(item.id, status)}
              onSelectRange={onSelectRange}
            />
          ))}
        </div>
      )}
      {other.length > 0 && (
        <div className="mt-6 flex flex-col gap-3">
          <h3 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            Quotes & Insights
          </h3>
          {other.map((item) => (
            <ReviewItemCard
              key={item.id}
              item={item}
              status={localOverrides[item.id] ?? item.reviewStatus}
              onStatusChange={(status) => handleStatus(item.id, status)}
              onSelectRange={onSelectRange}
            />
          ))}
        </div>
      )}
    </section>
  )
}