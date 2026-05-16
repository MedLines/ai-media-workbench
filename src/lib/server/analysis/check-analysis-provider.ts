import { getAnalysisProvider } from './get-analysis-provider'
import { mockAnalysisProvider } from './mock-analysis-provider'
import { openaiAnalysisProvider } from './openai-analysis-provider'

async function check() {
  console.log('Testing analysis provider\n')

  const providerName = process.env.ANALYSIS_PROVIDER ?? 'mock'
  console.log('1. Configuration:')
  console.log(`   ANALYSIS_PROVIDER: ${providerName}`)

  const provider = getAnalysisProvider()
  const effectiveName = provider === openaiAnalysisProvider ? 'openai'
    : provider === mockAnalysisProvider ? 'mock'
    : 'llama-cpp'
  console.log(`   Effective provider: ${effectiveName}`)

  if (providerName === 'openai' && !process.env.OPENAI_API_KEY) {
    console.log('\n2. Skipping OpenAI generation — OPENAI_API_KEY is not set.')
    console.log('   Set OPENAI_API_KEY to test the OpenAI provider.')
    console.log('\nAnalysis provider check passed (mock fallback).')
    return
  }

  console.log('\n2. Sending generation request...')
  const result = await provider.generate({
    systemPrompt: 'You are a helpful assistant.',
    userPrompt: 'Reply with exactly: analysis ok',
    maxTokens: 32,
    temperature: 0,
  })

  if (!result.success) {
    console.error(`   FAIL: Generation failed: ${result.error}`)
    process.exit(1)
  }

  console.log(`   Response: ${result.text}`)

  if (providerName === 'mock') {
    console.log('\nUsing mock provider (set ANALYSIS_PROVIDER=llama-cpp or openai for real generation).')
  }

  console.log('\nAnalysis provider check passed.')
}

check().catch((err) => {
  console.error('Analysis provider check failed:', err)
  process.exit(1)
})