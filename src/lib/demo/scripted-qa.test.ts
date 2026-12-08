import { describe, expect, it } from 'vitest'
import { sampleProject } from '@/data/sample-project'
import { parseStreamingAnswerSnapshot } from '@/lib/client/parse-streaming-answer'
import { toWireText } from '@/lib/client/scripted-qa-stream'
import { answerDemoQuestion, DEMO_SUGGESTED_QUESTIONS, SCRIPTED_QA } from './scripted-qa'

const segmentIds = new Set(sampleProject.transcript.map((segment) => segment.id))

describe('scripted demo answers', () => {
  it('cite only real transcript segments', () => {
    for (const entry of SCRIPTED_QA) {
      expect(entry.answer.citations.ranges.length).toBeGreaterThan(0)
      for (const range of entry.answer.citations.ranges) expect(segmentIds.has(range.segmentId)).toBe(true)
    }
  })

  it('answer each suggested question with its own script', () => {
    for (const question of DEMO_SUGGESTED_QUESTIONS) {
      const entry = SCRIPTED_QA.find((candidate) => candidate.question === question)
      expect(answerDemoQuestion(question)).toBe(entry?.answer)
    }
  })

  it('match typed questions by keyword', () => {
    const byQuestion = (start: string) => SCRIPTED_QA.find((entry) => entry.question.startsWith(start))?.answer
    expect(answerDemoQuestion('who invented the laser?')).toBe(byQuestion('Who built'))
    expect(answerDemoQuestion('what do the mirrors do')).toBe(byQuestion('How do the mirrors'))
    expect(answerDemoQuestion('tl;dr please, summarize it')).toBe(byQuestion('Summarise'))
  })

  it('fall back to transcript moments, then to an honest miss', () => {
    const moments = answerDemoQuestion('barcode scanners')
    expect(moments.citations.ranges.map((range) => range.segmentId)).toContain('seg-03')

    const miss = answerDemoQuestion('what is the stock price of tesla')
    expect(miss.citations.ranges).toHaveLength(0)
    expect(miss.blocks[0]).toMatchObject({ kind: 'paragraph' })
  })

  it('stream in the wire format the live parser reads', () => {
    for (const entry of SCRIPTED_QA) {
      const snapshot = parseStreamingAnswerSnapshot(toWireText(entry.answer))
      expect(snapshot.blocks).toHaveLength(entry.answer.blocks.length)
      expect(snapshot.blocks.every((block) => block.isComplete)).toBe(true)
    }
  })
})
