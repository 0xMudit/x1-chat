import { create } from 'zustand'
import type { Chat, Message, Settings } from '@/types'

const DEFAULTS: Settings = {
  system: '',
  ctx: 4096,
  predict: -1,
  temp: 0.7,
  showPerf: true,
  autoTitle: true,
}

interface Store {
  // chats
  chats: Chat[]
  activeId: string | null
  setActiveId: (id: string | null) => void
  addChat: (chat: Chat) => void
  updateChat: (id: string, patch: Partial<Chat>) => void
  deleteChat: (id: string) => void
  pushMessage: (chatId: string, msg: Message) => void
  updateLastAssistant: (chatId: string, patch: Partial<Message>) => void
  popLastMessage: (chatId: string) => void

  // settings
  settings: Settings
  setSettings: (s: Settings) => void

  // model
  selectedModel: string
  setSelectedModel: (m: string) => void

  // theme
  theme: 'dark' | 'light'
  toggleTheme: () => void

  // generating state
  generating: boolean
  setGenerating: (v: boolean) => void

  // online state
  online: boolean
  setOnline: (v: boolean) => void

  // persist all
  persist: () => void
  hydrate: () => void
}

function load<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback }
  catch { return fallback }
}

function save(key: string, value: unknown) {
  if (typeof window === 'undefined') return
  try { localStorage.setItem(key, JSON.stringify(value)) }
  catch { /* storage full */ }
}

export { DEFAULTS }

export const useStore = create<Store>((set, get) => ({
  chats: [],
  activeId: null,
  settings: { ...DEFAULTS },
  selectedModel: '',
  theme: 'dark',
  generating: false,
  online: false,

  setActiveId: (id) => { set({ activeId: id }); save('active', id) },

  addChat: (chat) => {
    const chats = [chat, ...get().chats]
    set({ chats })
    save('chats', chats)
  },

  updateChat: (id, patch) => {
    const chats = get().chats.map(c => c.id === id ? { ...c, ...patch } : c)
    set({ chats })
    save('chats', chats)
  },

  deleteChat: (id) => {
    const chats = get().chats.filter(c => c.id !== id)
    const activeId = get().activeId === id ? (chats[0]?.id ?? null) : get().activeId
    set({ chats, activeId })
    save('chats', chats)
    save('active', activeId)
  },

  pushMessage: (chatId, msg) => {
    const chats = get().chats.map(c =>
      c.id === chatId ? { ...c, messages: [...c.messages, msg] } : c
    )
    set({ chats })
    save('chats', chats)
  },

  updateLastAssistant: (chatId, patch) => {
    const chats = get().chats.map(c => {
      if (c.id !== chatId) return c
      const messages = [...c.messages]
      const last = messages[messages.length - 1]
      if (last?.role === 'assistant') {
        messages[messages.length - 1] = { ...last, ...patch }
      }
      return { ...c, messages }
    })
    set({ chats })
    save('chats', chats)
  },

  popLastMessage: (chatId) => {
    const chats = get().chats.map(c => {
      if (c.id !== chatId) return c
      return { ...c, messages: c.messages.slice(0, -1) }
    })
    set({ chats })
    save('chats', chats)
  },

  setSettings: (s) => {
    set({ settings: s })
    save('settings', s)
  },

  setSelectedModel: (m) => { set({ selectedModel: m }); save('model', m) },

  toggleTheme: () => {
    const theme = get().theme === 'dark' ? 'light' : 'dark'
    set({ theme })
    save('theme', theme)
    if (typeof document !== 'undefined')
      document.documentElement.dataset.theme = theme
  },

  setGenerating: (v) => set({ generating: v }),
  setOnline: (v) => set({ online: v }),

  persist: () => {
    const { chats, activeId } = get()
    save('chats', chats)
    save('active', activeId)
  },

  hydrate: () => {
    const chats = load<Chat[]>('chats', [])
    const activeId = load<string | null>('active', null)
    const settings = { ...DEFAULTS, ...load<Partial<Settings>>('settings', {}) }
    const selectedModel = load<string>('model', '')
    const theme = load<'dark' | 'light'>('theme', 'dark')
    set({ chats, activeId, settings, selectedModel, theme })
    if (typeof document !== 'undefined')
      document.documentElement.dataset.theme = theme
  },
}))