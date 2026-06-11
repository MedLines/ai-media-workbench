// SPIKE / THROWAWAY — plan 007 vector retrieval spike. Do not import from production code.

import { loadDotEnvLocal } from './load-env'

loadDotEnvLocal()

const LLAMA_CPP_BASE_URL = process.env.LLAMA_CPP_BASE_URL ?? 'http://localhost:8033/v1'
const LLAMA_CPP_MODEL = process.env.LLAMA_CPP_MODEL ?? ''
const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? ''
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1'
const EMBEDDING_MODEL_OPENAI = 'text-embedding-3-small'
const BATCH_SIZE = 64
const LLAMA_TIMEOUT_MS = 15_000

export type EmbeddingBackend = 'llama.cpp' | 'openai'

let resolvedBackend: EmbeddingBackend | null = null
let resolvedModel = ''
let resolvedDimension = 0

export function getEmbeddingBackendInfo() {
  return {
    backend: resolvedBackend,
    model: resolvedModel,
    dimension: resolvedDimension,
  }
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function resolveLlamaModel(): Promise<string> {
  if (LLAMA_CPP_MODEL) return LLAMA_CPP_MODEL
  const response = await fetchWithTimeout(`${LLAMA_CPP_BASE_URL}/models`, {}, LLAMA_TIMEOUT_MS)
  if (!response.ok) throw new Error(`llama models HTTP ${response.status}`)
  const payload = await response.json() as { data?: { id: string }[] }
  const id = payload.data?.[0]?.id
  if (!id) throw new Error('llama.cpp returned no models')
  return id
}

async function embedBatchLlama(texts: string[], model: string): Promise<number[][]> {
  const response = await fetchWithTimeout(
    `${LLAMA_CPP_BASE_URL}/embeddings`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, input: texts }),
    },
    LLAMA_TIMEOUT_MS * 4,
  )
  if (!response.ok) {
    const body = await response.text().catch(() => '')
    throw new Error(`llama embeddings HTTP ${response.status}: ${body.slice(0, 200)}`)
  }
  const payload = await response.json() as { data?: { embedding: number[] }[] }
  const vectors = (payload.data ?? []).map((row) => row.embedding)
  if (vectors.length !== texts.length) {
    throw new Error(`llama embeddings count mismatch: ${vectors.length} vs ${texts.length}`)
  }
  return vectors
}

async function embedBatchOpenAI(texts: string[]): Promise<number[][]> {
  if (!OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not set')
  const response = await fetch(`${OPENAI_BASE_URL}/embeddings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({ model: EMBEDDING_MODEL_OPENAI, input: texts }),
  })
  if (!response.ok) {
    const body = await response.text().catch(() => '')
    throw new Error(`openai embeddings HTTP ${response.status}: ${body.slice(0, 200)}`)
  }
  const payload = await response.json() as { data?: { embedding: number[] }[] }
  const vectors = (payload.data ?? []).map((row) => row.embedding)
  if (vectors.length !== texts.length) {
    throw new Error(`openai embeddings count mismatch: ${vectors.length} vs ${texts.length}`)
  }
  return vectors
}

async function resolveBackend(): Promise<EmbeddingBackend> {
  if (resolvedBackend) return resolvedBackend

  try {
    const model = await resolveLlamaModel()
    const probe = await embedBatchLlama(['probe'], model)
    if (probe[0]?.length) {
      resolvedBackend = 'llama.cpp'
      resolvedModel = model
      resolvedDimension = probe[0].length
      return resolvedBackend
    }
  } catch {
    // fall through to OpenAI
  }

  if (!OPENAI_API_KEY) {
    throw new Error('No embedding backend available: llama.cpp failed and OPENAI_API_KEY is unset')
  }

  const probe = await embedBatchOpenAI(['probe'])
  resolvedBackend = 'openai'
  resolvedModel = EMBEDDING_MODEL_OPENAI
  resolvedDimension = probe[0].length
  return resolvedBackend
}

export async function embed(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return []
  const backend = await resolveBackend()
  const results: number[][] = []

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE)
    const vectors = backend === 'llama.cpp'
      ? await embedBatchLlama(batch, resolvedModel)
      : await embedBatchOpenAI(batch)
    results.push(...vectors)
  }

  return results
}
