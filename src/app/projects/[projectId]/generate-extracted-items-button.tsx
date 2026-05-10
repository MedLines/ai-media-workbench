'use client'

import { useState, useTransition } from 'react'
import { generateExtractedItemsAction } from './actions'

interface GenerateExtractedItemsButtonProps {
  projectId: string
}

export function GenerateExtractedItemsButton({ projectId }: GenerateExtractedItemsButtonProps) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const handleGenerate = () => {
    setError(null)
    startTransition(async () => {
      const result = await generateExtractedItemsAction(projectId)
      if (!result.success) {
        setError(result.error)
      }
    })
  }

  return (
    <div>
      <button
        onClick={handleGenerate}
        disabled={isPending}
        className="bg-blue-600 text-white rounded px-4 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
      >
        {isPending ? 'Generating...' : 'Generate extracted items'}
      </button>
      {error && (
        <p className="text-red-600 text-sm mt-2">{error}</p>
      )}
    </div>
  )
}