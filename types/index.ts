export interface Message {
  id?: string
  role: 'user' | 'assistant' | 'system'
  content: string
  images?: string[]   // base64 or dataUrl
  stopped?: boolean
  perf?: {
    tps: number
    evalCount: number
    promptTokens: number
    totalMs: number
  }
}

export interface Chat {
  id: string
  title: string
  messages: Message[]
  pinned: boolean
  createdAt: number
}

export interface Settings {
  system: string
  ctx: number
  predict: number
  temp: number
  showPerf: boolean
  autoTitle: boolean
  sidebarCollapsed?: boolean
}

export interface LocalModel {
  name: string
  model?: string
  modified_at?: string
  size?: number
  details?: {
    family?: string
    parameter_size?: string
    quantization_level?: string
    format?: string
  }
}

export interface ModelInfo {
  modelfile?: string
  modified_at?: string
  details?: {
    family?: string
    parameter_size?: string
    quantization_level?: string
    format?: string
  }
}
