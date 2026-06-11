import fs from 'node:fs'
import path from 'node:path'

export function loadDotEnvLocal() {
  const envLocalPath = path.resolve(process.cwd(), '.env.local')
  if (!fs.existsSync(envLocalPath)) return

  const content = fs.readFileSync(envLocalPath, 'utf-8')
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const normalized = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed
    const eq = normalized.indexOf('=')
    if (eq === -1) continue
    const key = normalized.slice(0, eq).trim()
    let value = normalized.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (!(key in process.env)) {
      process.env[key] = value
    }
  }
}
