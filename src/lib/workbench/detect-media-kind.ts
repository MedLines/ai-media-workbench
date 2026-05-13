import type { MediaKind } from './types'

const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v'])

export function detectMediaKind(filePath: string | undefined): MediaKind {
  if (!filePath) return 'audio'
  const dotIndex = filePath.lastIndexOf('.')
  if (dotIndex === -1) return 'audio'
  const ext = filePath.slice(dotIndex).toLowerCase()
  return VIDEO_EXTENSIONS.has(ext) ? 'video' : 'audio'
}