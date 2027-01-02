import {withServerId} from '@/lib/api-models'
import {forget} from '@/lib/workspace'
import {clearStoredActiveChat, isConversationBlocked} from '@/lib/recovery'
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
  sidebarCollapsed: false,
}

interface Store {
  // chats
  chats: Chat[]
  activeId: string | null
  pendingCategory: string
  changingModel: boolean
  setActiveId: (id: string | null, category?: string) => void
  addChat: (chat: Chat) => Promise<string | null>
  appendLocalMessage: (chatId: string, msg: Message) => void
  updateChat: (id: string, patch: Partial<Chat>) => void
  deleteChat: (id: string) => void
  pushMessage: (chatId: string, msg: Message) => void
  updateLastAssistant: (chatId: string, patch: Partial<Message>) => void
  flushLastAssistant: (chatId: string) => void
  popLastMessage: (chatId: string) => void

  // settings
  settings: Settings
  setSettings: (s: Settings) => void

  // model
  failedChats:string[]
  hydrated: boolean
  selectedModel: string
  setSelectedModel: (m: string) => void

  // theme
  theme: 'dark' | 'light'
  toggleTheme: () => void

  // generating state
  generating: boolean
  replies: Record<string, 'queued' | 'running'>
  replyState: (id: string, state?: 'queued' | 'running') => void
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

let writing = Promise.resolve()
function persistPreferences({ theme, settings }: Store) {
  writing = writing.then(() => apiCall('/api/preferences', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ theme, settings }), keepalive: true,
  })).catch(err => console.error('Failed to save preferences', err))
}

// Messages get a temporary local id until the server returns the real one.
// Patches that arrive while the create request is in flight are kept and
// sent once the real id is known.
let messageWrites: Promise<void> = Promise.resolve()
let metadataWrites: Promise<void> = Promise.resolve()
const pendingLocalIds = new Set<string>()
const pendingMessagePatches = new Map<string, Partial<Message>>()

function putMessagePatch(chatId: string, messageId: string, patch: Partial<Message>): Promise<unknown> {
  return apiCall(`/api/chats/${chatId}/messages/${messageId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: patch.content,
      stopped: patch.stopped,
      perf: patch.perf,
    }),
  })
}

function saveMessagePatch(chatId: string, messageId: string, patch: Partial<Message>) {
  putMessagePatch(chatId, messageId, patch).catch((err) => {
    console.error('Failed to update message:', err)
  })
}

// Streaming saves are batched: at most one PUT per message every 500 ms,
// plus one immediate flush when the reply ends, stops, or errors.
const SAVE_INTERVAL_MS = 500

interface SaveState {
  chatId: string
  messageId: string
  patch: Partial<Message>
  timer: ReturnType<typeof setTimeout> | null
  inFlight: boolean
  lastSentAt: number
  urgent: boolean
}

const saveStates = new Map<string, SaveState>()

async function flushSaveState(st: SaveState): Promise<void> {
  if (st.timer) {
    clearTimeout(st.timer)
    st.timer = null
  }
  if (st.inFlight) {
    st.urgent = true
    return
  }

  // Create request still in flight: hold the patch until the server id arrives
  if (pendingLocalIds.has(st.messageId)) {
    pendingMessagePatches.set(st.messageId, {
      ...pendingMessagePatches.get(st.messageId),
      ...st.patch,
    })
    st.patch = {}
    return
  }

  if (Object.keys(st.patch).length === 0) {
    if (!st.urgent) saveStates.delete(st.messageId)
    return
  }

  const toSend = st.patch
  st.patch = {}
  st.inFlight = true
  st.urgent = false
  st.lastSentAt = Date.now()

  try {
    await putMessagePatch(st.chatId, st.messageId, toSend)
  } catch (err) {
    console.error('Failed to update message:', err)
  } finally {
    st.inFlight = false
    if (Object.keys(st.patch).length > 0) {
      const wait = st.urgent ? 0 : Math.max(0, SAVE_INTERVAL_MS - (Date.now() - st.lastSentAt))
      if (wait <= 0) {
        void flushSaveState(st)
      } else {
        st.timer = setTimeout(() => {
          st.timer = null
          void flushSaveState(st)
        }, wait)
      }
    } else {
      saveStates.delete(st.messageId)
    }
  }
}

function queueMessageSave(chatId: string, messageId: string, patch: Partial<Message>, immediate = false) {
  let st = saveStates.get(messageId)
  if (!st) {
    st = {
      chatId,
      messageId,
      patch: {},
      timer: null,
      inFlight: false,
      lastSentAt: 0,
      urgent: false,
    }
    saveStates.set(messageId, st)
  }
  st.patch = { ...st.patch, ...patch }

  if (immediate) {
    st.urgent = true
    void flushSaveState(st)
    return
  }
  if (st.inFlight) return

  const elapsed = Date.now() - st.lastSentAt
  if (st.lastSentAt === 0 || elapsed >= SAVE_INTERVAL_MS) {
    void flushSaveState(st)
  } else if (!st.timer) {
    st.timer = setTimeout(() => {
      st.timer = null
      void flushSaveState(st)
    }, SAVE_INTERVAL_MS - elapsed)
  }
}

function stored(key:string){
  try {return localStorage.getItem(key)}catch{return null}
}
function legacy<T extends object>(key:string,fallback:T):T {
  try{
    const value=JSON.parse(stored(key)||'null')
    if(!value||typeof value!=='object'||Array.isArray(value)!==Array.isArray(fallback))return fallback
    return value
  }catch{return fallback}
}
export const useStore = create<Store>((set, get) => ({
  chats: [],
  activeId: null,
  pendingCategory: '',
  changingModel: false,
  settings: { ...DEFAULTS },
  failedChats:[],
  hydrated: false,
  selectedModel: '',
  theme: 'dark',
  generating: false,
  replies: {},
  replyState: (id,state) => set(s=>{
    const replies={...s.replies}
    if(state)replies[id]=state
    else delete replies[id]
    return {replies,generating:Object.keys(replies).length>0}
  }),
  online: false,

  setActiveId: (id, category = '') => { set(s=>({activeId:id,pendingCategory:id ? '' : category,chats:s.chats.filter(c=>!c.id.startsWith('temp-')||c.id===id)})) },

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
    const previous = get().chats.find(c => c.id === id)
    if (!previous) return
    const chats = get().chats.map(c => c.id === id ? { ...c, ...patch } : c)
    set({ chats })
    if(id.startsWith('temp-'))return
    // Preserve the order of quick edits. Reconcile only the fields that
    // were still showing this optimistic change when the write failed.
    metadataWrites = metadataWrites.then(async () => {
      try {
        await apiCall(`/api/chats/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
          keepalive: true,
        })
      } catch {
        const saved = await apiCall(`/api/chats/${id}`).catch(() => previous)
        set(state => ({ chats: state.chats.map(c => c.id !== id ? c : {
          ...c,
          ...(patch.title !== undefined && c.title === patch.title ? { title: saved.title } : {}),
          ...(patch.pinned !== undefined && c.pinned === patch.pinned ? { pinned: !!saved.pinned } : {}),
        }) }))
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('x1-save-error'))
      }
    })
  },

  deleteChat: (id) => {
    if(get().replies[id])return
    const chats = get().chats.filter(c => c.id !== id)
    const activeId = get().activeId === id ? (chats[0]?.id ?? null) : get().activeId
    set({ chats, activeId })
    if(id.startsWith('temp-'))return
    forget(id)
    // Fire and forget - API call
    apiCall(`/api/chats/${id}`, { method: 'DELETE' }).catch((err) => {
      console.error('Failed to delete chat:', err)
    })
  },

  pushMessage: (chatId, msg) => {
    if(chatId.startsWith('temp-'))return get().appendLocalMessage(chatId,msg)
    const localId = msg.id ?? uid()
    const message: Message = { ...msg, id: localId }
    pendingLocalIds.add(localId)
    const chats = get().chats.map(c =>
      c.id === chatId ? { ...c, messages: [...c.messages, message] } : c
    )
    set({ chats })
    // Keep user and assistant rows in conversation order even with large images.
    messageWrites = messageWrites.then(() => apiCall(`/api/chats/${chatId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: msg.role,
        content: msg.content,
        images: msg.images,
        stopped: msg.stopped,
        perf: msg.perf,
      }),
    })).then((data) => {
      pendingLocalIds.delete(localId)
      saveStates.delete(localId)
      const queued = pendingMessagePatches.get(localId)
      pendingMessagePatches.delete(localId)

      // Swap the temporary id for the server id
      set({
        chats: get().chats.map(c =>
          c.id === chatId
            ? { ...c, messages: c.messages.map(m => m.id === localId ? withServerId(m,data.id) : m) }
            : c
        ),
      })

      if (queued) saveMessagePatch(chatId, data.id, queued)
    }).catch((err) => {
      pendingLocalIds.delete(localId)
      pendingMessagePatches.delete(localId)
      saveStates.delete(localId)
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
        if (lastId) {
          queueMessageSave(chatId, lastId, patch)
        }
      }
      return { ...c, messages }
    })
    set({ chats })
  },

  flushLastAssistant: (chatId) => {
    const chat = get().chats.find(c => c.id === chatId)
    const last = chat?.messages[chat.messages.length - 1]
    if (!last || last.role !== 'assistant' || !last.id) return
    queueMessageSave(
      chatId,
      last.id,
      { content: last.content, stopped: last.stopped, perf: last.perf },
      true
    )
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
    persistPreferences(get())
    // Fire and forget - save to localStorage as backup
    try { localStorage.setItem('qqchat.settings', JSON.stringify(s)) } catch { /* ignore */ }
  },

  setSelectedModel: (m) => {
    set({ selectedModel: m })
    try { localStorage.setItem('qqchat.model', m) } catch { /* ignore */ }
  },

  toggleTheme: () => {
    const theme = get().theme === 'dark' ? 'light' : 'dark'
    set({ theme })
    persistPreferences(get())
    try { localStorage.setItem('qqchat.theme', theme) } catch { /* unavailable */ }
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

      const prefsRequest = apiCall('/api/preferences').catch(() => ({}))
      // Limit concurrent reads to avoid flooding the local server with large image histories.
      let cursor = 0
      const failed:string[]=[]
      async function loadMessages(){
        while(cursor < formattedChats.length){
          const chat = formattedChats[cursor++]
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
          failed.push(chat.id)
        }
        }
      }
      await Promise.all(Array.from({length:Math.min(4,formattedChats.length)},loadMessages))
      if(failed.length)void import('@/lib/dialogs').then(({notify})=>notify('Some chats could not load',failed.length+' conversation(s) could not be read. Restart X1 to retry.'))
      const prefs = await prefsRequest
      const settings = { ...DEFAULTS, ...(prefs.settings ?? legacy('qqchat.settings',{})) }
      const selectedModel = get().selectedModel || stored('qqchat.model') || ''
      const theme = prefs.theme ?? stored('qqchat.theme') ?? 'dark'
      const currentActive = get().activeId
      const activeId = currentActive && isConversationBlocked(currentActive) ? null : currentActive
      if (currentActive && !activeId) clearStoredActiveChat(currentActive)
      set({ hydrated:true, failedChats:failed, chats: formattedChats, activeId, settings, selectedModel, theme })
      if (typeof document !== 'undefined')
        document.documentElement.dataset.theme = theme
    } catch (error) {
      console.error('Failed to hydrate from database:', error)
      // Fall back to localStorage
      const chats = legacy<Chat[]>('qqchat.chats',[]).filter(c=>c&&typeof c.id==='string'&&typeof c.title==='string'&&Array.isArray(c.messages))
      const storedActiveId = stored('qqchat.active') || null
      const activeId = storedActiveId && isConversationBlocked(storedActiveId) ? null : storedActiveId
      if (storedActiveId && !activeId) clearStoredActiveChat(storedActiveId)
      const settings = { ...DEFAULTS, ...legacy('qqchat.settings',{}) }
      const selectedModel = stored('qqchat.model') || ''
      const theme = (stored('qqchat.theme') || 'dark') as 'dark' | 'light'
      set({ hydrated:true, chats, activeId, settings, selectedModel, theme })
      if (typeof document !== 'undefined')
        document.documentElement.dataset.theme = theme
    }
  },
}))
