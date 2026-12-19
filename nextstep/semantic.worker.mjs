// Run inference off the UI thread. The model only ranks shared read-only documents.
import {
  env,
  pipeline,
} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js'
env.allowLocalModels = false
env.backends.onnx.wasm.numThreads = 1
const examples = {
  plan: [
    'What should I do next for the lunch project?',
    'What is the next piece of work after surveying classmates?',
    'What should I tackle first?',
    'Things left to do on my project',
    'Where do I begin my work?',
  ],
  progress: [
    'How far along is the student?',
    'What has Aanya completed already?',
    'What has she achieved this week?',
    'How much has my child managed to do?',
    'Which milestones are behind me?',
    'Have we made any progress?',
  ],
  session: [
    'Who is my mentor?',
    'When is my next meeting with Meera?',
    'What should I bring to the Saturday review?',
    'What time does my appointment start?',
    'What materials must I take to the call?',
    'Who am I talking to on Saturday?',
  ],
  support: [
    'How could a family member encourage Aanya?',
    'What can we do to help at home?',
    'What can a parent do to support a student?',
    'How can I help my daughter without taking over?',
  ],
  policy: [
    'I cannot make the appointment. Can we reschedule?',
    'How do I change the date of the review?',
    'Could we find an alternative slot?',
    'Can the call be moved?',
    'Can I choose another day for the appointment?',
  ],
  unknown: [
    'Help me order food',
    'What is the weather?',
    'I want to ask about something else',
    'What is the capital of France?',
    'How do I get to school?',
    'Hello there',
  ],
}
const entries = Object.entries(examples).flatMap(([key, strings]) =>
  strings.map((text) => ({ key, text })),
)
let model, vectors
async function embed(texts) {
  return (await model(texts, { pooling: 'mean', normalize: true })).tolist()
}
async function start() {
  model = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
    dtype: 'q8',
    device: 'wasm',
    revision: '751bff37182d3f1213fa05d7196b954e230abad9',
  })
  vectors = await embed(entries.map((e) => e.text))
  postMessage({ type: 'ready' })
}
onmessage = async ({ data }) => {
  try {
    if (data.type === 'start') return await start()
    const [vector] = await embed([data.q])
    const best = new Map()
    for (let i = 0; i < vectors.length; i++) {
      const score = vectors[i].reduce((a, b, j) => a + b * vector[j], 0)
      const key = entries[i].key
      best.set(key, Math.max(best.get(key) || 0, score))
    }
    const [[key, score], [, runner]] = Array.from(best.entries()).sort((a, b) => b[1] - a[1])
    postMessage({
      type: 'choice',
      id: data.id,
      hint: score >= 0.43 && score - runner >= 0.035 ? key : 'unknown',
      score,
    })
  } catch (error) {
    postMessage({ type: 'error', message: error.message })
  }
}
