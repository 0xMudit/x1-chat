import { isRunningInExpoGo } from 'expo'
import { File, Paths, Directory } from 'expo-file-system'
import { createDownloadResumable } from 'expo-file-system/legacy'
import { totalMemory } from 'expo-device'
import { phone } from './yuri'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import type { LlamaContext } from 'llama.rn'
import models from '../assets/models.json'
import type { Message } from './chats'

export const expoPreview = isRunningInExpoGo()
export const previewLimit =
  'Expo Go saves your selection here. To download a model and generate replies, open the X1 Chat APK and choose the model there.'
let llama: typeof import('llama.rn') | undefined
function loadLlama() {
  if (!llama) {
    try {
      llama = require('llama.rn') as typeof import('llama.rn')
    } catch {
      throw Error('On-device models require a development build (not available in Expo Go).')
    }
  }
  return llama
}

// The mobile Mini model uses 266 MiB of weights and a reduced batch on small phones.
const mini = models.find((m) => m.id === 'SmolVLM-256M')
if (mini) mini.ram = 2
export { models }
export type Model = (typeof models)[number]
type Spec = { name: string; bytes: number; sha256: string; remote?: string }
const GB = 1024 ** 3
const folder = new Directory(Paths.document, 'models')
const target = (f: Spec) => new File(folder, f.name)
export const memory = totalMemory ? Math.round(totalMemory / GB) : 0
export const modelSize = (m: Model) => m.files.reduce((n, f) => n + f.bytes, 0)
export const missing = (m: Model) =>
  m.files.reduce((n, f) => n + (target(f).size === f.bytes ? 0 : f.bytes), 0)
export function reason(m: Model) {
  if (memory && memory < m.ram) return 'Needs ' + m.ram + ' GB RAM'
  const bytes = missing(m)
  if (bytes && bytes + 500 * 1024 ** 2 > Paths.availableDiskSpace) return 'Low storage'
  return ''
}
export const size = (n: number) =>
  n >= GB ? (n / GB).toFixed(1) + ' GB' : Math.ceil(n / 1024 ** 2) + ' MB'

export function removable(m: Model, active: string) {
  const current = models.find((row) => row.id === active)
  if (!expoPreview && (!current || active === m.id || current.baseId === m.id)) return []
  const parts = m.baseId
    ? m.files.slice(1)
    : [...m.files, ...models.filter((row) => row.baseId === m.id).flatMap((row) => row.files.slice(1))]
  return parts.map(target).filter((file) => file.exists)
}
async function verify(file: File, spec: Spec) {
  if (!file.exists || file.size !== spec.bytes) return false
  if (phone?.verifyModel) return phone.verifyModel(file.uri, spec.sha256)
  const hash = sha256.create(),
    reader = file.open()
  try {
    let left = spec.bytes,
      count = 0
    while (left > 0) {
      const chunk = await reader.readBytes(Math.min(left, 512 * 1024))
      if (!chunk.length) return false
      hash.update(chunk)
      left -= chunk.length
      if (++count % 4 === 0) await new Promise((r) => setTimeout(r, 0))
    }
    return bytesToHex(hash.digest()) === spec.sha256
  } finally {
    reader.close()
  }
}
let download: ReturnType<typeof createDownloadResumable> | undefined
let cancelled = false
export function cancelDownload() {
  cancelled = true
  void download?.cancelAsync().catch(() => {})
}
export async function install(model: Model, progress: (value: string) => void) {
  if (expoPreview) throw Error(previewLimit)
  if (reason(model)) throw Error(reason(model))
  if (!folder.exists) folder.create({ intermediates: true })
  cancelled = false
  let completed = 0
  const checked = new Set<string>()
  for (const spec of model.files as Spec[]) {
    if (cancelled) throw Error('Download cancelled.')
    const file = target(spec),
      part = new File(folder, spec.name + '.partial')
    if (!file.exists || file.size !== spec.bytes) {
      const url =
        'https://huggingface.co/' +
        model.repo +
        '/resolve/' +
        model.revision +
        '/' +
        encodeURIComponent(spec.remote || spec.name)
      if (part.exists) part.delete()
      download = createDownloadResumable(url, part.uri, {}, (p) =>
        progress(
          'Downloading · ' +
            Math.floor(((completed + p.totalBytesWritten) * 100) / modelSize(model)) +
            '%',
        ),
      )
      try {
        const result = await download.downloadAsync()
        if (cancelled || !result) throw Error('Download cancelled.')
        progress('Checking ' + model.label + '…')
        if (result.status !== 200 || !(await verify(part, spec)))
          throw Error('Model verification failed. Please retry.')
        if (file.exists) file.delete()
        await part.move(file)
        checked.add(spec.sha256)
      } finally {
        download = undefined
        const unpacked = new File(folder, spec.name + '.partial')
        if (unpacked.exists) unpacked.delete()
      }
    }
    completed += spec.bytes
  }
  if (cancelled) throw Error('Download cancelled.')
  return checked
}

let runtime: LlamaContext | undefined
let loaded = ''
export async function release() {
  if (runtime) await runtime.release()
  loaded = ''
  runtime = undefined
}
export async function load(
  model: Model,
  gpu: boolean,
  progress: (value: string) => void,
  fresh?: ReadonlySet<string>,
) {
  if (expoPreview) throw Error(previewLimit)
  const name = model.id + '-' + gpu
  if (runtime && loaded === name) return runtime
  if (reason(model)) throw Error(reason(model))
  if (missing(model)) throw Error('Open Local models and download ' + model.label + ' first.')
  await release()
  progress('Checking model…')
  for (const spec of model.files) {
    if (fresh?.has(spec.sha256)) continue
    if (!(await verify(target(spec), spec))) {
      if (target(spec).exists) target(spec).delete()
      throw Error('Model file damaged. Download it again.')
    }
  }
  const [file, projection] = model.files
  const { initLlama } = loadLlama()
  const start = async (accelerate: boolean) => {
    progress('Starting ' + model.label + '…')
    const ctx = await initLlama({
      model: target(file).uri,
      n_ctx: 4096,
      n_batch: memory && memory < 4 ? 64 : 256,
      n_gpu_layers: accelerate ? 99 : 0,
      ctx_shift: !projection,
      use_mmap: true,
    })
    try {
      if (
        projection &&
        !(await ctx.initMultimodal({ path: target(projection).uri, use_gpu: accelerate }))
      )
        throw Error('Image support unavailable.')
      return ctx
    } catch (e) {
      await ctx.release()
      throw e
    }
  }
  try {
    runtime = await start(gpu)
  } catch (e) {
    if (!gpu) throw e
    runtime = await start(false)
  }
  loaded = name
  return runtime
}
export function stop() {
  return runtime?.stopCompletion()
}
export async function reply(
  model: Model,
  gpu: boolean,
  system: string,
  history: Message[],
  progress: (s: string) => void,
  delta: (text: string) => void,
  signal: AbortSignal,
) {
  const last = history.at(-1)
  if (last?.pictures?.length && model.files.length < 2) throw Error('Choose an image model first.')
  const ctx = await load(model, gpu, progress)
  if (signal.aborted) return ''
  const messages = []
  let remaining = last?.pictures?.length ? 4500 : 8000
  for (const msg of history.slice().reverse()) {
    if (remaining <= 0) break
    const text = msg.content.slice(0, remaining)
    remaining -= text.length
    const content =
      msg === last && msg.pictures?.length
        ? [
            { type: 'text' as const, text },
            ...msg.pictures.map((p) => ({ type: 'image_url' as const, image_url: { url: p.uri } })),
          ]
        : text
    messages.unshift({ role: msg.role, content })
  }
  progress(ctx.gpu ? 'Replying on GPU…' : 'Replying on CPU…')
  const result = await ctx.completion(
    {
      messages: [
        {
          role: 'system',
          content: system.slice(0, 1200) || 'You are Yuri, the helpful assistant in X1 Chat.',
        },
        ...messages,
      ],
      n_predict: 640,
      temperature: 0.65,
      stop: ['<|im_end|>', '<|endoftext|>', '<end_of_utterance>'],
    },
    (token) => {
      if (!signal.aborted) delta(token.token)
    },
  )
  return result.text.trim()
}
