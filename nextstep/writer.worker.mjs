import {
  env,
  pipeline,
} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js'
env.allowLocalModels = false
env.backends.onnx.wasm.numThreads = 1
let writer
onmessage = async ({ data }) => {
  try {
    if (data.type === 'start') {
      writer = await pipeline('text-generation', 'HuggingFaceTB/SmolLM2-360M-Instruct', {
        revision: 'a10cc1512eabd3dde888204e902eca88bddb4951',
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (p) => {
          if (p.status === 'progress' && p.total > 10000000)
            postMessage({ type: 'progress', value: Math.floor(p.progress) })
        },
      })
      return postMessage({ type: 'ready' })
    }
    const messages = [
      {
        role: 'system',
        content:
          'You help a teenager practise interviewing classmates about the school lunch queue. Write one short, friendly, open-ended interview question in English. Ask about a real experience. Avoid names or personal information. Only output the question.',
      },
      { role: 'user', content: 'Write one interview question about ' + data.topic + '.' },
    ]
    const result = await writer(messages, {
      max_new_tokens: 38,
      do_sample: false,
      return_full_text: false,
    })
    const value = result[0].generated_text
    postMessage({
      type: 'answer',
      id: data.id,
      value: typeof value === 'string' ? value : value.at(-1).content,
    })
  } catch (error) {
    postMessage({ type: 'error', message: error.message })
  }
}
