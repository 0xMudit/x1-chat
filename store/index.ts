import { create } from 'zustand'
import type { Chat, Message, Settings } from '@/types'
import { uid } from '@/lib/utils'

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
  addChat: (chat: Chat) => Promise<string | null>
  appendLocalMessage: (chatId: string, msg: Message) => void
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
  hydrate: () => Promise<void>
}

// API helper functions
async function apiCall(url: string, options?: RequestInit): Promise<any> {
  const res = await fetch(url, options)
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error || `API error: ${res.status}`)
  }
  return res.json()
}

export { DEFAULTS }

// Messages get a temporary local id until the server returns the real one.
// Patches that arrive while the create request is in flight are kept and
// sent once the real id is known.
const pendingLocalIds = new Set<string>()
const pendingMessagePatches = new Map<string, Partial<Message>>()

function saveMessagePatch(chatId: string, messageId: string, patch: Partial<Message>) {
  apiCall(`/api/chats/${chatId}/messages/${messageId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: patch.content,
      stopped: patch.stopped,
      perf: patch.perf,
    }),
  }).catch((err) => {
    console.error('Failed to update message:', err)
  })
}

export const useStore = create<Store>((set, get) => ({
  chats: [],
  activeId: null,
  settings: { ...DEFAULTS },
  selectedModel: '',
  theme: 'dark',
  generating: false,
  online: false,

  setActiveId: (id) => { set({ activeId: id }) },

  addChat: async (chat) => {
    const chats = [chat, ...get().chats]
    set({ chats })
    try {
      const data = await apiCall('/api/chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: chat.title, pinned: chat.pinned }),
      })
      // Swap the temporary id for the server id
      set({
        chats: get().chats.map(c =>
          c.id === chat.id ? { ...c, id: data.id } : c
        ),
      })
      if (get().activeId === chat.id) {
        set({ activeId: data.id })
      }
      return data.id as string
    } catch (err) {
      console.error('Failed to create chat:', err)
      return null
    }
  },

  appendLocalMessage: (chatId, msg) => {
    const chats = get().chats.map(c =>
      c.id === chatId ? { ...c, messages: [...c.messages, msg] } : c
    )
    set({ chats })
  },

  updateChat: (id, patch) => {
    const chats = get().chats.map(c => c.id === id ? { ...c, ...patch } : c)
    set({ chats })
    // Fire and forget - API call
    apiCall(`/api/chats/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).catch((err) => {
      console.error('Failed to update chat:', err)
    })
  },

  deleteChat: (id) => {
    const chats = get().chats.filter(c => c.id !== id)
    const activeId = get().activeId === id ? (chats[0]?.id ?? null) : get().activeId
    set({ chats, activeId })
    // Fire and forget - API call
    apiCall(`/api/chats/${id}`, { method: 'DELETE' }).catch((err) => {
      console.error('Failed to delete chat:', err)
    })
  },

  pushMessage: (chatId, msg) => {
    const localId = msg.id ?? uid()
    const message: Message = { ...msg, id: localId }
    pendingLocalIds.add(localId)
    const chats = get().chats.map(c =>
      c.id === chatId ? { ...c, messages: [...c.messages, message] } : c
    )
    set({ chats })
    // Fire and forget - API call
    apiCall(`/api/chats/${chatId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: msg.role,
        content: msg.content,
        images: msg.images,
        stopped: msg.stopped,
        perf: msg.perf,
      }),
    }).then((data) => {
      pendingLocalIds.delete(localId)
      const queued = pendingMessagePatches.get(localId)
      pendingMessagePatches.delete(localId)

      // Swap the temporary id for the server id
      set({
        chats: get().chats.map(c =>
          c.id === chatId
            ? { ...c, messages: c.messages.map(m => m.id === localId ? { ...m, id: data.id } : m) }
            : c
        ),
      })

      if (queued) saveMessagePatch(chatId, data.id, queued)
    }).catch((err) => {
      pendingLocalIds.delete(localId)
      pendingMessagePatches.delete(localId)
      console.error('Failed to add message:', err)
    })
  },

  updateLastAssistant: (chatId, patch) => {
    const chats = get().chats.map(c => {
      if (c.id !== chatId) return c
      const messages = [...c.messages]
      const last = messages[messages.length - 1]
      if (last?.role === 'assistant') {
        messages[messages.length - 1] = { ...last, ...patch }
        const lastId = last.id
        if (lastId && pendingLocalIds.has(lastId)) {
          // Create request still in flight: keep the newest patch and flush later
          pendingMessagePatches.set(lastId, { ...pendingMessagePatches.get(lastId), ...patch })
        } else if (lastId) {
          saveMessagePatch(chatId, lastId, patch)
        }
      }
      return { ...c, messages }
    })
    set({ chats })
  },

  popLastMessage: (chatId) => {
    const chats = get().chats.map(c => {
      if (c.id !== chatId) return c
      return { ...c, messages: c.messages.slice(0, -1) }
    })
    set({ chats })
  },

  setSettings: (s) => {
    set({ settings: s })
    // Fire and forget - save to localStorage as backup
    try { localStorage.setItem('qqchat.settings', JSON.stringify(s)) } catch { /* ignore */ }
  },

  setSelectedModel: (m) => { set({ selectedModel: m }) },

  toggleTheme: () => {
    const theme = get().theme === 'dark' ? 'light' : 'dark'
    set({ theme })
    if (typeof document !== 'undefined')
      document.documentElement.dataset.theme = theme
  },

  setGenerating: (v) => set({ generating: v }),
  setOnline: (v) => set({ online: v }),

  persist: () => {
    // No-op - API handles persistence
  },

  hydrate: async () => {
    try {
      // Fetch chats from API
      const chats = await apiCall('/api/chats')
      const formattedChats: Chat[] = chats.map((c: any) => ({
        id: c.id,
        title: c.title,
        messages: [],
        pinned: c.pinned,
        createdAt: c.created_at ? new Date(c.created_at).getTime() : Date.now(),
      }))

      // Load messages for each chat
      for (const chat of formattedChats) {
        try {
          const msgs = await apiCall(`/api/chats/${chat.id}/messages`)
          chat.messages = msgs.map((m: any) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            images: m.images,
            stopped: m.stopped,
            perf: m.perf,
          }))
        } catch {
          console.error('Failed to load messages for chat:', chat.id)
        }
      }

      // Load settings from localStorage as fallback
      const settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('qqchat.settings') || '{}') }
      const selectedModel = localStorage.getItem('qqchat.model') || ''
      const theme = (localStorage.getItem('qqchat.theme') || 'dark') as 'dark' | 'light'

      set({ chats: formattedChats, settings, selectedModel, theme })
      if (typeof document !== 'undefined')
        document.documentElement.dataset.theme = theme
    } catch (error) {
      console.error('Failed to hydrate from database:', error)
      // Fall back to localStorage
      const chats = JSON.parse(localStorage.getItem('qqchat.chats') || '[]')
      const activeId = localStorage.getItem('qqchat.active') || null
      const settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('qqchat.settings') || '{}') }
      const selectedModel = localStorage.getItem('qqchat.model') || ''
      const theme = (localStorage.getItem('qqchat.theme') || 'dark') as 'dark' | 'light'
      set({ chats, activeId, settings, selectedModel, theme })
      if (typeof document !== 'undefined')
        document.documentElement.dataset.theme = theme
    }
  },
}))