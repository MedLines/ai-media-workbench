import { getAnalysisProvider } from './get-analysis-provider'

async function check() {
  console.log('Testing analysis provider\n')

  const providerName = process.env.ANALYSIS_PROVIDER ?? 'mock'
  console.log('1. Configuration:')
  console.log(`   ANALYSIS_PROVIDER: ${providerName}`)

  const provider = getAnalysisProvider()
  console.log(`   Provider: ${providerName === 'llama-cpp' ? 'llama-cpp' : 'mock'}`)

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
    console.log('\nUsing mock provider (set ANALYSIS_PROVIDER=llama-cpp for real generation).')
  }

  console.log('\nAnalysis provider check passed.')
}

check().catch((err) => {
  console.error('Analysis provider check failed:', err)
  process.exit(1)
})