const LLAMA_CPP_BASE_URL = process.env.LLAMA_CPP_BASE_URL ?? 'http://localhost:8033/v1'
const LLAMA_CPP_MODEL = process.env.LLAMA_CPP_MODEL ?? ''

async function check() {
  console.log('Testing llama.cpp server connectivity\n')

  console.log('1. Configuration:')
  console.log(`   LLAMA_CPP_BASE_URL: ${LLAMA_CPP_BASE_URL}`)
  console.log(`   LLAMA_CPP_MODEL:    ${LLAMA_CPP_MODEL || '(not set, will use first available)'}`)

  console.log('\n2. Listing models...')
  let modelsResponse: Response
  try {
    modelsResponse = await fetch(`${LLAMA_CPP_BASE_URL}/models`)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`   FAIL: Could not reach llama.cpp server at ${LLAMA_CPP_BASE_URL}`)
    console.error(`   Error: ${msg}`)
    console.error('   Make sure llama.cpp server is running before using llama-based analysis.')
    process.exit(1)
  }

  if (!modelsResponse.ok) {
    const body = await modelsResponse.text()
    console.error(`   FAIL: /models returned HTTP ${modelsResponse.status}`)
    console.error(`   Body: ${body}`)
    process.exit(1)
  }

  let modelsPayload: { data?: { id: string }[] }
  try {
    modelsPayload = await modelsResponse.json()
  } catch {
    console.error('   FAIL: /models response is not valid JSON')
    process.exit(1)
  }

  const modelIds: string[] = (modelsPayload.data ?? []).map((m) => m.id)

  if (modelIds.length === 0) {
    console.error('   FAIL: No models available on the server.')
    console.error('   Load a model before running analysis features.')
    process.exit(1)
  }

  console.log(`   Available models (${modelIds.length}):`)
  for (const id of modelIds) {
    console.log(`     - ${id}`)
  }

  const model = LLAMA_CPP_MODEL || modelIds[0]
  console.log(`\n   Using model: ${model}`)

  console.log('\n3. Sending generation request...')
  let completionResponse: Response
  try {
    completionResponse = await fetch(`${LLAMA_CPP_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: 'Reply with exactly: llama ok' }],
        max_tokens: 32,
        temperature: 0,
      }),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`   FAIL: Generation request failed: ${msg}`)
    process.exit(1)
  }

  if (!completionResponse.ok) {
    const body = await completionResponse.text()
    console.error(`   FAIL: /chat/completions returned HTTP ${completionResponse.status}`)
    console.error(`   Body: ${body}`)
    process.exit(1)
  }

  let completionPayload: {
    choices?: { message?: { content?: string; reasoning_content?: string }; finish_reason?: string }[]
  }
  try {
    completionPayload = await completionResponse.json()
  } catch {
    console.error('   FAIL: Completion response is not valid JSON')
    process.exit(1)
  }

  const choice = completionPayload.choices?.[0]
  const content = choice?.message?.content
  const reasoningContent = choice?.message?.reasoning_content
  const finishReason = choice?.finish_reason

  if (!content || content.trim().length === 0) {
    console.error('   FAIL: No content in completion response')
    if (reasoningContent && reasoningContent.length > 0) {
      console.error('   Note: model produced reasoning_content but no assistant content.')
      console.error('   This typically happens with Qwen reasoning models.')
      console.error('   Start llama.cpp with --reasoning-budget 0 or use a non-reasoning model.')
    }
    if (finishReason) {
      console.error(`   finish_reason: ${finishReason}`)
    }
    console.error(`   Response: ${JSON.stringify(completionPayload).substring(0, 500)}`)
    process.exit(1)
  }

  console.log(`   Response: ${content}`)
  console.log('\nllama.cpp server check passed.')
}

check().catch((err) => {
  console.error('llama.cpp server check failed:', err)
  process.exit(1)
})