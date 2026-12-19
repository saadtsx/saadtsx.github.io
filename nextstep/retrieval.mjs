// Nearest-example intent retrieval. Training examples are separate from evaluations.
// Only shared, read-only tools are available through this route.
const examples = {
  plan: [
    'what should I work on',
    'what can I do now',
    'where do I begin',
    'give me something to do',
    'what is my assignment',
    'how do I make the prototype',
    'what is left to do',
  ],
  session: [
    'when do we meet Meera',
    'what time is the call',
    'what day is our call',
    'what do I take to the call',
    'when am I meeting my coach',
  ],
  progress: [
    'what has Aanya achieved',
    'how far along are we',
    'how far has she got',
    'show the finished work',
    'what has she accomplished',
  ],
  support: [
    'what can we do at home',
    'how can I encourage her',
    'how do I get involved as a parent',
    'can I be her practice partner',
  ],
  policy: [
    'change the booking',
    'can we switch times',
    'how do I change the date',
    'what if I need another slot',
  ],
}
const tokens = (s) =>
  s
    .toLowerCase()
    .match(/[a-z]+/g)
    ?.filter(
      (t) =>
        ![
          'a',
          'the',
          'is',
          'are',
          'to',
          'do',
          'i',
          'we',
          'my',
          'has',
          'can',
          'she',
          'her',
          'at',
          'our',
          'me',
          'on',
          'it',
        ].includes(t),
    ) || []
const docs = Object.entries(examples).flatMap(([key, list]) =>
  list.map((text) => ({ key, terms: new Set(tokens(text)) })),
)
const idf = new Map()
for (const { terms } of docs) for (const t of terms) idf.set(t, (idf.get(t) || 0) + 1)
function weight(t) {
  return Math.log((docs.length + 1) / (1 + (idf.get(t) || 0))) ** 2
}
const norm = (terms) => Math.sqrt([...terms].reduce((s, t) => s + weight(t), 0))
export function retrieve(q) {
  const query = new Set(
      tokens(q).filter((t) => !['when', 'which', 'why', 'what', 'how'].includes(t)),
    ),
    ranks = {}
  for (const { key, terms } of docs) {
    const dot = [...query].reduce((s, t) => s + (terms.has(t) ? weight(t) : 0), 0)
    const score = dot / (norm(terms) * norm(query) || 1)
    ranks[key] = Math.max(score, ranks[key] || 0)
  }
  const [[best, top], [, second]] = Object.entries(ranks).sort((a, b) => b[1] - a[1])
  return top >= 0.53 && top - second >= 0.09 ? best : 'unknown'
}
export const retrievalChecks = [
  ['Where should I begin?', 'plan'],
  ['My assignment?', 'plan'],
  ['When is our call?', 'session'],
  ['How far along is she?', 'progress'],
  ['What has she achieved?', 'progress'],
  ['Can I encourage her?', 'support'],
  ['Can we switch times please?', 'policy'],
  ['Explain photosynthesis', 'unknown'],
  ['Pizza recipe', 'unknown'],
  ['My flight ticket', 'unknown'],
]
