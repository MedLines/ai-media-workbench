import type { StructuredAnswer } from '@/lib/workbench/types'
import type { QaStreamHandlers } from './qa-stream'

/**
 * Plays a pre-written answer through the same handlers as the live Q&A stream, so the hosted demo
 * shows the real streaming view. The text is sent in the model's wire format
 * ({"blocks":[{"type":...}]}), which parseStreamingAnswerSnapshot reads as it grows.
 */

const FIRST_TOKEN_DELAY_MS = 450
const TICK_MS = 24
const TARGET_DURATION_MS = { min: 900, max: 2400 }

export function toWireText(answer: StructuredAnswer): string {
  return JSON.stringify({
    blocks: answer.blocks.map((block) => {
      if (block.kind === 'list') return { type: 'list', items: block.items }
      if (block.kind === 'quote') return { type: 'quote', text: block.text, attribution: block.attribution }
      return { type: 'paragraph', text: block.text }
    }),
  })
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      },
      { once: true },
    )
  })
}

export async function streamScriptedAnswer(
  answer: StructuredAnswer,
  handlers: QaStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const wire = toWireText(answer)
  const duration = Math.min(TARGET_DURATION_MS.max, Math.max(TARGET_DURATION_MS.min, wire.length * 3))
  const chunk = Math.max(4, Math.ceil(wire.length / (duration / TICK_MS)))

  await wait(FIRST_TOKEN_DELAY_MS, signal)
  for (let end = chunk; end < wire.length; end += chunk) {
    handlers.onDelta?.(wire.slice(0, end))
    await wait(TICK_MS, signal)
  }
  handlers.onDelta?.(wire)
  handlers.onDone?.({ structuredAnswer: answer })
}
