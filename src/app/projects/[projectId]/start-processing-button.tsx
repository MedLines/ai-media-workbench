'use client'

import { useActionState } from 'react'
import { startFakeProcessing, type StartProcessingResult } from './actions'

export function StartProcessingButton({ projectId }: { projectId: string }) {
  const [result, formAction, isPending] = useActionState(
    async (_prev: StartProcessingResult | null, _formData: FormData) => {
      return startFakeProcessing(projectId)
    },
    null,
  )

  return (
    <div className="space-y-2">
      <form action={formAction}>
        <button
          type="submit"
          disabled={isPending}
          className="bg-blue-600 text-white rounded px-4 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {isPending ? 'Processing...' : 'Start processing'}
        </button>
      </form>
      {result && !result.success && (
        <p className="text-red-600 text-sm">{result.error}</p>
      )}
    </div>
  )
}