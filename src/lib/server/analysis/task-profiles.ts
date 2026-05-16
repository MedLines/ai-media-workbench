import type { AnalysisInput } from './types'

const ANALYSIS_MAX_TOKENS = parseInt(process.env.ANALYSIS_MAX_TOKENS ?? '2048', 10)
const MAX_TOKENS_CAP = 6144

export type TaskProfileName = 'qa' | 'extracted-items' | 'chapters' | 'deep-analysis'

export interface TaskProfile {
  temperature: number
  maxTokens: number
  responseMode: 'text' | 'json'
  retryMultiplier: number
}

export const TASK_PROFILES: Record<TaskProfileName, TaskProfile> = {
  qa: {
    temperature: 0.3,
    maxTokens: 2048,
    responseMode: 'json',
    retryMultiplier: 2,
  },
  'extracted-items': {
    temperature: 0.2,
    maxTokens: 2048,
    responseMode: 'json',
    retryMultiplier: 2,
  },
  chapters: {
    temperature: 0.1,
    maxTokens: 2048,
    responseMode: 'json',
    retryMultiplier: 2,
  },
  'deep-analysis': {
    temperature: 0.5,
    maxTokens: 4096,
    responseMode: 'text',
    retryMultiplier: 2,
  },
}

export function getTaskProfile(name: TaskProfileName): TaskProfile {
  return TASK_PROFILES[name]
}

export function getCappedMaxTokens(profile: TaskProfile): number {
  const requested = Math.max(profile.maxTokens, ANALYSIS_MAX_TOKENS)
  return Math.min(requested, MAX_TOKENS_CAP)
}

export function getRetryMaxTokens(profile: TaskProfile): number {
  return Math.min(getCappedMaxTokens(profile) * profile.retryMultiplier, MAX_TOKENS_CAP)
}

export function buildAnalysisInput(
  profile: TaskProfile,
  overrides: Omit<AnalysisInput, 'temperature' | 'maxTokens' | 'responseMode'>,
): AnalysisInput {
  return {
    ...overrides,
    temperature: profile.temperature,
    maxTokens: getCappedMaxTokens(profile),
    responseMode: profile.responseMode,
  }
}

export function buildRetryAnalysisInput(
  profile: TaskProfile,
  overrides: Omit<AnalysisInput, 'temperature' | 'maxTokens' | 'responseMode'>,
): AnalysisInput {
  return {
    ...overrides,
    temperature: profile.temperature,
    maxTokens: getRetryMaxTokens(profile),
    responseMode: profile.responseMode,
  }
}