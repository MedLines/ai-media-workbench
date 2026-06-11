// SPIKE / THROWAWAY — plan 007 vector retrieval spike. Do not import from production code.

export const SPIKE_CORPUS_PROJECT_ID = 'proj-f19a66f1-8f77-46dd-98b1-231f1854f073'

export interface EvalQuestion {
  id: string
  question: string
  kind: 'exact' | 'paraphrase'
  expectedSegmentIds: string[]
}

export const EVAL_QUESTIONS: EvalQuestion[] = [
  {
    id: 'q1',
    question: 'What do they discuss about TypeScript with React?',
    kind: 'exact',
    expectedSegmentIds: ['seg-caeb8265-e80d-425a-9335-e0c3a9128851', 'seg-3e0ddbe4-03b8-4368-884f-a41e3e5211a8'],
  },
  {
    id: 'q2',
    question: 'How do unit tests relate to TypeScript?',
    kind: 'exact',
    expectedSegmentIds: ['seg-caa35a22-60ec-47e8-b3af-a6309c38e65c', 'seg-145fa5e4-e041-46e3-a3fb-0802cb20ef4e'],
  },
  {
    id: 'q3',
    question: 'How to test types?',
    kind: 'exact',
    expectedSegmentIds: ['seg-a096863c-9086-4ca2-b3a7-3488aa27bcc5', 'seg-7173b03d-85c1-4a81-9721-823e9dedd3c1'],
  },
  {
    id: 'q4',
    question: 'Who is Scott?',
    kind: 'exact',
    expectedSegmentIds: ['seg-5dbe1bfe-5b23-441b-8e93-a073e76c2d04'],
  },
  {
    id: 'q5',
    question: 'What did they say about building a design system?',
    kind: 'exact',
    expectedSegmentIds: ['seg-b7a010f3-8e6b-404a-b519-a2a660d7de82'],
  },
  {
    id: 'q6',
    question: 'Can static typing reduce the need for test suites?',
    kind: 'paraphrase',
    expectedSegmentIds: ['seg-caa35a22-60ec-47e8-b3af-a6309c38e65c', 'seg-145fa5e4-e041-46e3-a3fb-0802cb20ef4e'],
  },
  {
    id: 'q7',
    question: 'What is the easiest way to learn typed React development?',
    kind: 'paraphrase',
    expectedSegmentIds: ['seg-24968a39-9603-449c-956d-4d35568036c2', 'seg-0410758a-7c9b-4cbc-bba0-ad3e1250a164'],
  },
  {
    id: 'q8',
    question: 'Who works at CVS Health?',
    kind: 'paraphrase',
    expectedSegmentIds: ['seg-62654536-2f78-43de-b561-447a103d55cc'],
  },
  {
    id: 'q9',
    question: 'How do you build UI components with compile-time guarantees?',
    kind: 'paraphrase',
    expectedSegmentIds: ['seg-4c6a3c64-3a46-4df0-bbf4-c5b2bf1cd42f'],
  },
  {
    id: 'q10',
    question: 'Will the presenters cover React hooks?',
    kind: 'paraphrase',
    expectedSegmentIds: ['seg-7c0b0ee4-9031-444c-916c-f825257d8a32'],
  },
]
