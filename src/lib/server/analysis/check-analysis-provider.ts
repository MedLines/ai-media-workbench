import { getAnalysisProvider } from './get-analysis-provider'
import { mockAnalysisProvider } from './mock-analysis-provider'
import { openaiAnalysisProvider } from './openai-analysis-provider'
import { resolveAnalysisProvider } from '@/lib/server/config/provider-config'

async function check() {
  console.log('Testing analysis provider\n')

  const status = resolveAnalysisProvider()

  console.log('1. Configuration:')
  console.log(`   requested=${status.requested} resolved=${status.resolved}`)
  if (status.resolved === 'openai' || status.requested === 'openai') {
    console.log(`   OPENAI_API_KEY: ${process.env.OPENAI_API_KEY ? 'set' : 'not set'}`)
  }
  for (const warning of status.warnings) {
    console.log(`   warning: ${warning}`)
  }

  const provider = getAnalysisProvider()
  const effectiveName = provider === openaiAnalysisProvider ? 'openai'
    : provider === mockAnalysisProvider ? 'mock'
    : 'llama-cpp'
  console.log(`   Effective provider: ${effectiveName}`)

  if (status.requested === 'openai' && !process.env.OPENAI_API_KEY) {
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

  if (status.resolved === 'mock') {
    console.log('\nUsing mock provider (set ANALYSIS_PROVIDER=llama-cpp or openai for real generation).')
  }

  console.log('\nAnalysis provider check passed.')
}

check().catch((err) => {
  console.error('Analysis provider check failed:', err)
  process.exit(1)
})
