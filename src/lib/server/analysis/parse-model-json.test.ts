import { describe, expect, it } from 'vitest'
import { extractJsonStr } from '../generate-extracted-items'

describe('extractJsonStr', () => {
  it('extracts JSON from a fenced block with language tag', () => {
    expect(extractJsonStr('```json\n{"a":1}\n```')).toBe('{"a":1}')
  })

  it('extracts JSON from a fence without language tag', () => {
    expect(extractJsonStr('```\n{"a":1}\n```')).toBe('{"a":1}')
  })

  it('extracts a bare object with surrounding prose', () => {
    expect(extractJsonStr('Sure! {"a": 1} hope that helps')).toBe('{"a": 1}')
  })

  it('extracts a bare array', () => {
    expect(extractJsonStr('Here is the data: [1, 2, 3]')).toBe('[1, 2, 3]')
  })

  it('picks object when object appears before array', () => {
    expect(extractJsonStr('{"a": 1} and [2]')).toBe('{"a": 1}')
  })

  it('picks array when array appears before object', () => {
    expect(extractJsonStr('[1] then {"b": 2}')).toBe('[1]')
  })

  it('returns null when no JSON is present', () => {
    expect(extractJsonStr('I cannot answer that')).toBeNull()
  })

  it('returns null for unbalanced braces', () => {
    expect(extractJsonStr('{"a": 1')).toBeNull()
  })
})
