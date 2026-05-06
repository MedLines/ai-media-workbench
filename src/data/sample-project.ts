import type {
  MediaProject,
  JobState,
  TranscriptSegment,
  QaMessage,
  ExtractedItem,
} from '@/lib/workbench/types'

const transcript: TranscriptSegment[] = [
  {
    id: 'seg-01',
    startMs: 0,
    endMs: 4200,
    text: 'Welcome to The Creative Machine, where we explore the intersection of artificial intelligence and human creativity.',
    speaker: 'Elena',
  },
  {
    id: 'seg-02',
    startMs: 4200,
    endMs: 8700,
    text: "I'm your host, Elena Vasquez, and today we're diving into one of the most debated questions of our time.",
    speaker: 'Elena',
  },
  {
    id: 'seg-03',
    startMs: 8700,
    endMs: 14500,
    text: 'Can machines truly be creative, or are they just remixing what we humans have already made?',
    speaker: 'Elena',
  },
  {
    id: 'seg-04',
    startMs: 14500,
    endMs: 19800,
    text: "Joining me is Marcus Chen, a researcher at the MIT Media Lab who's been studying AI-assisted creative workflows for the past six years.",
    speaker: 'Elena',
  },
  {
    id: 'seg-05',
    startMs: 19800,
    endMs: 24000,
    text: "Elena, thanks for having me. It's a question I think about every single day.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-06',
    startMs: 24000,
    endMs: 29500,
    text: "And honestly, I think the question itself is a bit of a trap. When we say creative, we're loading the word with a lot of human baggage.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-07',
    startMs: 29500,
    endMs: 35200,
    text: "That's exactly where I wanted to start. What do you mean by a trap?",
    speaker: 'Elena',
  },
  {
    id: 'seg-08',
    startMs: 35200,
    endMs: 42000,
    text: "Well, creativity isn't a single thing. It's a bundle of capabilities. Novelty, intention, emotional resonance, cultural context. Machines can produce novelty, sure.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-09',
    startMs: 42000,
    endMs: 48800,
    text: "But intention? That requires understanding why you're making something, and for whom. Current AI models don't have that.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-10',
    startMs: 48800,
    endMs: 54100,
    text: "So you'd say the AI-generated painting that sold at Christie's for four hundred thousand dollars wasn't really creative?",
    speaker: 'Elena',
  },
  {
    id: 'seg-11',
    startMs: 54100,
    endMs: 61300,
    text: "I'd say the training data was creative. The architecture was creative. The curation process was creative. But the model itself? It had no concept of what a portrait means to a person.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-12',
    startMs: 61300,
    endMs: 66500,
    text: "That's a really important distinction. The creativity is distributed across the whole system, not just the endpoint.",
    speaker: 'Elena',
  },
  {
    id: 'seg-13',
    startMs: 66500,
    endMs: 72000,
    text: "Exactly. And that's why I think the more productive question isn't can machines be creative, but how should humans and machines collaborate?",
    speaker: 'Marcus',
  },
  {
    id: 'seg-14',
    startMs: 72000,
    endMs: 77400,
    text: "Let's talk about that collaboration model. What does good AI-assisted creative work look like right now?",
    speaker: 'Elena',
  },
  {
    id: 'seg-15',
    startMs: 77400,
    endMs: 83800,
    text: "The best examples I've seen treat the AI as a creative sparring partner. Not a replacement. Not a magic button.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-16',
    startMs: 83800,
    endMs: 90100,
    text: 'One architect I work with describes her workflow as conversation. She prompts, the model surprises her, and she takes that surprise somewhere the model never could.',
    speaker: 'Marcus',
  },
  {
    id: 'seg-17',
    startMs: 90100,
    endMs: 95500,
    text: "It's like jazz improvisation. The AI throws out a lick and the human musician bends it into something neither would have found alone.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-18',
    startMs: 95500,
    endMs: 100800,
    text: "I love that jazz analogy. But not everyone is a skilled improviser. What happens when the human in the loop doesn't have that skill?",
    speaker: 'Elena',
  },
  {
    id: 'seg-19',
    startMs: 100800,
    endMs: 107200,
    text: "That's the real risk. When the tool reduces friction to zero, you get volume without deliberation. A thousand okay images instead of one great one.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-20',
    startMs: 107200,
    endMs: 113500,
    text: "And I think that's already happening. The internet is flooding with AI-generated content that's technically proficient but emotionally hollow.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-21',
    startMs: 113500,
    endMs: 118700,
    text: "So we're back to intention. The human has to bring the why. The machine brings scale and variation.",
    speaker: 'Elena',
  },
  {
    id: 'seg-22',
    startMs: 118700,
    endMs: 124500,
    text: "Right. And there are other risks too. Attribution, for one. When an AI remixes thousands of artists' work, who gets credit?",
    speaker: 'Marcus',
  },
  {
    id: 'seg-23',
    startMs: 124500,
    endMs: 131200,
    text: "The current legal framework doesn't have a good answer for that. And I worry that we're treating it as a technical problem when it's really an ethical one.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-24',
    startMs: 131200,
    endMs: 136800,
    text: 'What about the economic dimension? There are real people losing freelance work to AI-generated alternatives.',
    speaker: 'Elena',
  },
  {
    id: 'seg-25',
    startMs: 136800,
    endMs: 143500,
    text: 'Absolutely. Illustrators, copywriters, stock photographers. The displacement is happening now, not in some hypothetical future.',
    speaker: 'Marcus',
  },
  {
    id: 'seg-26',
    startMs: 143500,
    endMs: 149100,
    text: "And the argument that it will create new jobs doesn't hold much water for the person who just lost their rent-paying gig.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-27',
    startMs: 149100,
    endMs: 154400,
    text: "So what's the path forward? How do we get the benefits without the harms?",
    speaker: 'Elena',
  },
  {
    id: 'seg-28',
    startMs: 154400,
    endMs: 161200,
    text: "I think it starts with transparency. People should know when they're interacting with AI-generated content.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-29',
    startMs: 161200,
    endMs: 167500,
    text: 'It continues with compensation models. If your data was used to train a model, you should share in the value that model creates.',
    speaker: 'Marcus',
  },
  {
    id: 'seg-30',
    startMs: 167500,
    endMs: 173800,
    text: 'And it ends, or at least it should end, with regulation that puts human creative work at the center, not as an afterthought.',
    speaker: 'Marcus',
  },
  {
    id: 'seg-31',
    startMs: 173800,
    endMs: 178600,
    text: 'That sounds like a broad agenda. Where do you see the most promising work happening in the next year or two?',
    speaker: 'Elena',
  },
  {
    id: 'seg-32',
    startMs: 178600,
    endMs: 184300,
    text: "I'm most excited about tools that make creativity accessible to people who were excluded before.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-33',
    startMs: 184300,
    endMs: 191000,
    text: "AI-assisted music composition for people who can't play an instrument. Visual storytelling for people who can't draw. Those are the use cases that matter.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-34',
    startMs: 191000,
    endMs: 196400,
    text: 'But the key word is assisted. Not replaced. The human is still the author. The AI is the instrument.',
    speaker: 'Marcus',
  },
  {
    id: 'seg-35',
    startMs: 196400,
    endMs: 201200,
    text: "The AI is the instrument. That might be the best framing I've heard all year.",
    speaker: 'Elena',
  },
  {
    id: 'seg-36',
    startMs: 201200,
    endMs: 207500,
    text: 'One more thing. I think we need better metaphors. Calling these systems artificial intelligence sets up expectations.',
    speaker: 'Marcus',
  },
  {
    id: 'seg-37',
    startMs: 207500,
    endMs: 213000,
    text: "Calling them tools for augmented creativity reframes the relationship. We're not competing with them. We're composing with them.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-38',
    startMs: 213000,
    endMs: 218600,
    text: 'Composing with them. Marcus, thank you so much. This has been a fantastic conversation.',
    speaker: 'Elena',
  },
  {
    id: 'seg-39',
    startMs: 218600,
    endMs: 224000,
    text: "Thank you, Elena. And to your listeners, go create something today. Not because AI can't, but because you can.",
    speaker: 'Marcus',
  },
  {
    id: 'seg-40',
    startMs: 224000,
    endMs: 230000,
    text: "That's our show. The Creative Machine is produced by Studio Lambda. Subscribe wherever you get your podcasts.",
    speaker: 'Elena',
  },
]

const jobState: JobState = {
  status: 'completed',
  progress: 100,
}

const chapters = [
  {
    id: 'ch-01',
    title: 'Opening & Introductions',
    startMs: 0,
    endMs: 24000,
    summary:
      'Elena introduces the show and guest Marcus Chen, posing the central question about machine creativity.',
  },
  {
    id: 'ch-02',
    title: 'Can Machines Be Creative?',
    startMs: 24000,
    endMs: 72000,
    summary:
      'Marcus argues that creativity is a bundle of capabilities. Machines produce novelty but lack intention and cultural context.',
  },
  {
    id: 'ch-03',
    title: 'The Collaboration Model',
    startMs: 72000,
    endMs: 118700,
    summary:
      'Discussion of AI as a creative sparring partner, the jazz improvisation analogy, and risks of frictionless creation.',
  },
  {
    id: 'ch-04',
    title: 'Risks and Concerns',
    startMs: 118700,
    endMs: 154400,
    summary:
      'Attribution problems, economic displacement, and the flood of emotionally hollow AI-generated content.',
  },
  {
    id: 'ch-05',
    title: 'Where We Go From Here',
    startMs: 154400,
    endMs: 230000,
    summary:
      'Transparency, compensation models, regulation, and the promise of AI as an instrument for augmented creativity.',
  },
]

const qaMessages: QaMessage[] = [
  {
    id: 'qa-01',
    role: 'user',
    content: 'What does Marcus mean by creativity being a trap of a question?',
    timestamp: 1700000000000,
  },
  {
    id: 'qa-02',
    role: 'assistant',
    content: {
      text: 'Marcus explains that the word "creative" bundles together several distinct capabilities: novelty, intention, emotional resonance, and cultural context. Machines can produce novelty, but intention requires understanding why something is being made and for whom. Calling something creative without unpacking these dimensions leads to a false equivalence between statistical pattern matching and genuine creative intent.',
      citations: {
        ranges: [
          {
            segmentId: 'seg-06',
            startMs: 24000,
            endMs: 29500,
            text: "When we say creative, we're loading the word with a lot of human baggage.",
          },
          {
            segmentId: 'seg-08',
            startMs: 35200,
            endMs: 42000,
            text: "Creativity isn't a single thing. It's a bundle of capabilities. Novelty, intention, emotional resonance, cultural context.",
          },
          {
            segmentId: 'seg-09',
            startMs: 42000,
            endMs: 48800,
            text: "Intention requires understanding why you're making something, and for whom. Current AI models don't have that.",
          },
        ],
      },
    },
    timestamp: 1700000001000,
  },
  {
    id: 'qa-03',
    role: 'user',
    content: 'How does the jazz analogy describe human-AI collaboration?',
    timestamp: 1700000002000,
  },
  {
    id: 'qa-04',
    role: 'assistant',
    content: {
      text: 'Marcus compares human-AI collaboration to jazz improvisation. The AI generates material that surprises the human creator, and the human takes that surprise in a direction the AI could not have found on its own. The key is that neither party works in isolation. The architect he works with describes her workflow as a conversation: she prompts, the model offers unexpected results, and she shapes those results with intention and taste.',
      citations: {
        ranges: [
          {
            segmentId: 'seg-17',
            startMs: 90100,
            endMs: 95500,
            text: "It's like jazz improvisation. The AI throws out a lick and the human musician bends it into something neither would have found alone.",
          },
          {
            segmentId: 'seg-16',
            startMs: 83800,
            endMs: 90100,
            text: 'She prompts, the model surprises her, and she takes that surprise somewhere the model never could.',
          },
        ],
      },
    },
    timestamp: 1700000003000,
  },
  {
    id: 'qa-05',
    role: 'user',
    content:
      'What risks does Marcus identify with AI-generated creative content?',
    timestamp: 1700000004000,
  },
  {
    id: 'qa-06',
    role: 'assistant',
    content: {
      text: 'Marcus highlights three main risks. First, volume without deliberation: when tools reduce friction to zero, people produce a thousand okay images instead of one great one. Second, attribution: when AI remixes thousands of artists\' work, there is no framework for crediting the original creators. Third, economic displacement: illustrators, copywriters, and stock photographers are already losing work to AI-generated alternatives, and the "new jobs" argument does not help people who have lost income today.',
      citations: {
        ranges: [
          {
            segmentId: 'seg-19',
            startMs: 100800,
            endMs: 107200,
            text: 'When the tool reduces friction to zero, you get volume without deliberation.',
          },
          {
            segmentId: 'seg-22',
            startMs: 118700,
            endMs: 124500,
            text: "When an AI remixes thousands of artists' work, who gets credit?",
          },
          {
            segmentId: 'seg-23',
            startMs: 124500,
            endMs: 131200,
            text: "The current legal framework doesn't have a good answer for that. We're treating it as a technical problem when it's really an ethical one.",
          },
          {
            segmentId: 'seg-25',
            startMs: 136800,
            endMs: 143500,
            text: 'Illustrators, copywriters, stock photographers. The displacement is happening now, not in some hypothetical future.',
          },
        ],
      },
    },
    timestamp: 1700000005000,
  },
]

const extractedItems: ExtractedItem[] = [
  {
    id: 'item-01',
    type: 'quote',
    title: '"The AI is the instrument"',
    content:
      'But the key word is assisted. Not replaced. The human is still the author. The AI is the instrument.',
    citations: {
      ranges: [
        {
          segmentId: 'seg-34',
          startMs: 191000,
          endMs: 196400,
          text: 'The key word is assisted. Not replaced. The human is still the author. The AI is the instrument.',
        },
      ],
    },
    timestamp: 191000,
  },
  {
    id: 'item-02',
    type: 'quote',
    title: '"Composing with them"',
    content:
      "Calling them tools for augmented creativity reframes the relationship. We're not competing with them. We're composing with them.",
    citations: {
      ranges: [
        {
          segmentId: 'seg-37',
          startMs: 207500,
          endMs: 213000,
          text: "We're not competing with them. We're composing with them.",
        },
      ],
    },
    timestamp: 207500,
  },
  {
    id: 'item-03',
    type: 'chapter',
    title: 'Can Machines Be Creative?',
    content:
      "Creativity is not a single capability but a bundle. Machines can produce novelty but lack intention, emotional resonance, and cultural context. The Christie's AI portrait was creative in its training data and curation, not in the model itself.",
    citations: {
      ranges: [
        {
          segmentId: 'seg-08',
          startMs: 35200,
          endMs: 42000,
          text: "Creativity isn't a single thing. It's a bundle of capabilities.",
        },
        {
          segmentId: 'seg-11',
          startMs: 54100,
          endMs: 61300,
          text: 'The training data was creative. The architecture was creative. The curation process was creative. But the model itself had no concept of what a portrait means to a person.',
        },
      ],
    },
    timestamp: 45000,
  },
  {
    id: 'item-04',
    type: 'chapter',
    title: 'The Collaboration Model',
    content:
      'The best AI-assisted workflows treat the AI as a creative sparring partner. Like jazz improvisation, the human prompts, the AI surprises, and the human shapes the surprise with intention. The danger is frictionless creation producing volume without deliberation.',
    citations: {
      ranges: [
        {
          segmentId: 'seg-15',
          startMs: 77400,
          endMs: 83800,
          text: 'The best examples treat the AI as a creative sparring partner. Not a replacement. Not a magic button.',
        },
        {
          segmentId: 'seg-17',
          startMs: 90100,
          endMs: 95500,
          text: "It's like jazz improvisation. The AI throws out a lick and the human musician bends it.",
        },
      ],
    },
    timestamp: 120000,
  },
  {
    id: 'item-05',
    type: 'chapter',
    title: 'Risks and Concerns',
    content:
      'Three core risks: attribution gaps where original creators receive no credit, economic displacement of working creatives, and a flood of technically proficient but emotionally hollow content.',
    citations: {
      ranges: [
        {
          segmentId: 'seg-22',
          startMs: 118700,
          endMs: 124500,
          text: "When an AI remixes thousands of artists' work, who gets credit?",
        },
        {
          segmentId: 'seg-25',
          startMs: 136800,
          endMs: 143500,
          text: 'The displacement is happening now, not in some hypothetical future.',
        },
      ],
    },
    timestamp: 180000,
  },
  {
    id: 'item-06',
    type: 'insight',
    title: 'The path forward',
    content:
      'Marcus outlines three pillars for responsible AI creativity: transparency about AI involvement, compensation models that share value with training data creators, and regulation centered on human creative work.',
    citations: {
      ranges: [
        {
          segmentId: 'seg-28',
          startMs: 154400,
          endMs: 161200,
          text: "Transparency. People should know when they're interacting with AI-generated content.",
        },
        {
          segmentId: 'seg-29',
          startMs: 161200,
          endMs: 167500,
          text: 'Compensation models. If your data was used to train a model, you should share in the value that model creates.',
        },
        {
          segmentId: 'seg-30',
          startMs: 167500,
          endMs: 173800,
          text: 'Regulation that puts human creative work at the center, not as an afterthought.',
        },
      ],
    },
    timestamp: 154400,
  },
]

export const sampleProject: MediaProject = {
  id: 'proj-demo-01',
  title: 'The Creative Machine — Episode 12: Can Machines Be Creative?',
  description:
    'Elena Vasquez talks with MIT researcher Marcus Chen about whether AI can truly be creative or is just remixing human work. They explore the collaboration model, attribution challenges, economic displacement, and a path forward centered on augmented creativity.',
  durationMs: 230000,
  audioUrl: '/samples/creative-machine-ep12.mp3',
  transcript,
  jobState,
  qaMessages,
  extractedItems,
  chapters,
}
