import type { StructuredAnswer } from '@/lib/workbench/types'

export interface QaStreamDonePayload {
  structuredAnswer: StructuredAnswer
}

export interface QaStreamHandlers {
  onDelta?: (accumulated: string) => void
  onDone?: (payload: QaStreamDonePayload) => void
  onError?: (message: string) => void
}

function parseSseEvents(buffer: string): { events: Array<{ event: string; data: string }>; remainder: string } {
  const events: Array<{ event: string; data: string }> = []
  let remainder = buffer
  let boundary = remainder.indexOf('\n\n')

  while (boundary !== -1) {
    const rawEvent = remainder.slice(0, boundary)
    remainder = remainder.slice(boundary + 2)

    let event = 'message'
    const dataLines: string[] = []
    for (const line of rawEvent.split('\n')) {
      if (line.startsWith('event:')) {
        event = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim())
      }
    }
    if (dataLines.length > 0) {
      events.push({ event, data: dataLines.join('\n') })
    }

    boundary = remainder.indexOf('\n\n')
  }

  return { events, remainder }
}

export async function consumeProjectQaStream(
  projectId: string,
  question: string,
  handlers: QaStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(`/projects/${projectId}/qa/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
    signal,
  })

  if (!response.ok) {
    if (response.status === 501) {
      throw new Error('STREAM_UNSUPPORTED')
    }
    const body = await response.text().catch(() => '')
    handlers.onError?.(body || `Request failed (HTTP ${response.status}).`)
    return
  }

  if (!response.body) {
    handlers.onError?.('Streaming response has no body.')
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let accumulated = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const { events, remainder } = parseSseEvents(buffer)
    buffer = remainder

    for (const { event, data } of events) {
      if (event === 'delta') {
        let payload: { text?: string }
        try {
          payload = JSON.parse(data) as { text?: string }
        } catch {
          continue
        }
        if (typeof payload.text === 'string') {
          accumulated += payload.text
          handlers.onDelta?.(accumulated)
        }
        continue
      }

      if (event === 'done') {
        let payload: QaStreamDonePayload
        try {
          payload = JSON.parse(data) as QaStreamDonePayload
        } catch {
          handlers.onError?.('Failed to parse completed answer.')
          return
        }
        handlers.onDone?.(payload)
        return
      }

      if (event === 'error') {
        let payload: { message?: string }
        try {
          payload = JSON.parse(data) as { message?: string }
        } catch {
          handlers.onError?.('Question answering failed.')
          return
        }
        handlers.onError?.(payload.message ?? 'Question answering failed.')
        return
      }
    }
  }

  handlers.onError?.('Stream ended before a completed answer was received.')
}
