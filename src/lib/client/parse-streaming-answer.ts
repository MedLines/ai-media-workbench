export interface StreamingDraftBlock {
  kind: 'paragraph' | 'quote' | 'list'
  text?: string
  attribution?: string
  items?: string[]
  isComplete: boolean
}

export interface StreamingAnswerSnapshot {
  blocks: StreamingDraftBlock[]
  hasStarted: boolean
}

function unescapeJsonString(value: string): string {
  try {
    return JSON.parse(`"${value}"`)
  } catch {
    return value.replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\')
  }
}

function splitJsonObjects(source: string): { complete: string[]; incomplete: string | null } {
  const complete: string[] = []
  let depth = 0
  let start = -1
  let inString = false
  let escape = false

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (escape) {
      escape = false
      continue
    }
    if (char === '\\' && inString) {
      escape = true
      continue
    }
    if (char === '"') {
      inString = !inString
      continue
    }
    if (inString) continue

    if (char === '{') {
      if (depth === 0) start = index
      depth += 1
      continue
    }

    if (char === '}') {
      depth -= 1
      if (depth === 0 && start >= 0) {
        complete.push(source.slice(start, index + 1))
        start = -1
      }
    }
  }

  const incomplete = depth > 0 && start >= 0 ? source.slice(start) : null
  return { complete, incomplete }
}

function wireBlockToDraft(raw: string, isComplete: boolean): StreamingDraftBlock | null {
  const typeMatch = /"type"\s*:\s*"(paragraph|quote|list)"/.exec(raw)
  if (!typeMatch) return null

  const kind = typeMatch[1] as StreamingDraftBlock['kind']

  if (kind === 'list') {
    const items: string[] = []
    const itemsMatch = /"items"\s*:\s*\[([\s\S]*?)(?:\]|$)/.exec(raw)
    if (itemsMatch) {
      const itemsContent = itemsMatch[1]
      const completeItemRe = /"((?:\\.|[^"\\])*)"(?=\s*,|\s*\]|$)/g
      let itemMatch: RegExpExecArray | null
      while ((itemMatch = completeItemRe.exec(itemsContent)) !== null) {
        if (itemMatch[1]) items.push(unescapeJsonString(itemMatch[1]))
      }

      const partialItemMatch = /,\s*"((?:\\.|[^"\\])*)$/.exec(itemsContent)
      if (partialItemMatch?.[1]) {
        return { kind, items, text: unescapeJsonString(partialItemMatch[1]), isComplete: false }
      }
    }

    if (items.length === 0 && !isComplete) return { kind, items: [], isComplete: false }
    if (items.length === 0) return null
    return { kind, items, isComplete }
  }

  const textMatch = /"text"\s*:\s*"((?:\\.|[^"\\])*)(?:"|$)/.exec(raw)
  const text = textMatch?.[1] ? unescapeJsonString(textMatch[1]) : ''
  const attributionMatch = /"attribution"\s*:\s*"((?:\\.|[^"\\])*)(?:"|$)/.exec(raw)
  const attribution = attributionMatch?.[1] ? unescapeJsonString(attributionMatch[1]) : undefined

  if (!text && !isComplete) {
    return { kind, text: '', ...(attribution ? { attribution } : {}), isComplete: false }
  }
  if (!text) return null

  return {
    kind,
    text,
    ...(attribution ? { attribution } : {}),
    isComplete,
  }
}

export function parseStreamingAnswerSnapshot(partial: string): StreamingAnswerSnapshot {
  const blocksMatch = /"blocks"\s*:\s*\[([\s\S]*)$/.exec(partial)
  if (!blocksMatch) {
    return { blocks: [], hasStarted: false }
  }

  const { complete, incomplete } = splitJsonObjects(blocksMatch[1])
  const blocks: StreamingDraftBlock[] = []

  for (const raw of complete) {
    const draft = wireBlockToDraft(raw, true)
    if (draft) blocks.push(draft)
  }

  if (incomplete) {
    const draft = wireBlockToDraft(incomplete, false)
    if (draft) blocks.push(draft)
  }

  return {
    blocks,
    hasStarted: blocks.length > 0 || /"text"\s*:\s*"/.test(blocksMatch[1]) || /"items"\s*:\s*\[/.test(blocksMatch[1]),
  }
}
