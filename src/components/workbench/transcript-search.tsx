'use client'

import { useState } from 'react'

interface TranscriptSearchProps {
  matchCount: number
  totalCount: number
  onQueryChange: (query: string) => void
}

export function TranscriptSearch({
  matchCount,
  totalCount,
  onQueryChange,
}: TranscriptSearchProps) {
  const [query, setQuery] = useState('')

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setQuery(value)
    onQueryChange(value)
  }

  const hasQuery = query.length > 0

  return (
    <div className="flex items-center gap-3">
      <input
        type="text"
        value={query}
        onChange={handleChange}
        placeholder="Search transcript..."
        className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-zinc-500 dark:focus:ring-zinc-500"
      />
      {hasQuery && (
        <span className="shrink-0 text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
          {matchCount}/{totalCount}
        </span>
      )}
    </div>
  )
}