import path from 'node:path'
import fs from 'node:fs'

const DATA_ROOT = path.join(process.cwd(), 'data')
const PROJECTS_DIR = path.join(DATA_ROOT, 'projects')

const ALLOWED_EXTENSIONS = new Set([
  '.mp3', '.mp4', '.wav', '.ogg', '.flac', '.m4a',
  '.webm', '.mkv', '.avi', '.mov',
])

function sanitizeFileName(fileName: string): string {
  const base = path.basename(fileName)
  const ext = path.extname(base).toLowerCase()
  const stem = base.slice(0, base.length - ext.length || base.length)

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(`File extension "${ext}" is not allowed`)
  }

  const safeStem = stem.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 200) || 'media'
  return `${safeStem}${ext}`
}

function projectDir(projectId: string): string {
  const safeId = projectId.replace(/[^a-zA-Z0-9_-]/g, '')
  if (!safeId || safeId !== projectId) {
    throw new Error(`Invalid project id: "${projectId}"`)
  }
  return path.join(PROJECTS_DIR, safeId)
}

function sourceDir(projectId: string): string {
  return path.join(projectDir(projectId), 'source')
}

export function createProjectMediaDirectory(projectId: string): string {
  const dir = sourceDir(projectId)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

export interface SaveProjectSourceMediaInput {
  projectId: string
  fileName: string
  data: Buffer | Uint8Array
}

export function saveProjectSourceMedia(input: SaveProjectSourceMediaInput): string {
  const safeName = sanitizeFileName(input.fileName)
  createProjectMediaDirectory(input.projectId)

  const destDir = sourceDir(input.projectId)
  const destPath = path.join(destDir, safeName)

  const resolved = path.resolve(destPath)
  if (!resolved.startsWith(path.resolve(destDir))) {
    throw new Error('Path traversal detected')
  }

  const buffer = Buffer.isBuffer(input.data) ? input.data : Buffer.from(input.data)
  fs.writeFileSync(resolved, buffer)

  return path.join('data', 'projects', input.projectId, 'source', safeName)
}

export function deleteProjectMediaDirectory(projectId: string): void {
  const dir = projectDir(projectId)
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

export function getProjectMediaPath(projectId: string, fileName: string): string {
  const safeName = sanitizeFileName(fileName)
  return path.join('data', 'projects', projectId, 'source', safeName)
}