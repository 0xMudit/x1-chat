export type Picture = { uri: string; time?: number }
export type Message = {
  role: 'user' | 'assistant'
  content: string
  pictures?: Picture[]
  bookmark?: boolean
}
export type Chat = {
  id: string
  title: string
  folder: string
  pinned?: boolean
  temporary?: boolean
  messages: Message[]
}
export type Category = { id: string; name: string; instructions: string }
export type Workflow = { name: string; prompt: string; yuri?: boolean }
export type Tool = {
  name: string
  endpoint: string
  action: string
  argument: string
  credential?: string
  json?: boolean
}
export type Desk = {
  setupSeen?: boolean
  browser?: 'chrome' | 'firefox' | 'brave' | 'default' | 'x1'
  wake?: boolean
  lang?: string
  voice?: string
  chats: Chat[]
  categories: Category[]
  model: string
  theme: 'dark' | 'light'
  system: string
  speak: boolean
  workflows: Workflow[]
  tools: Tool[]
  gpu: boolean
}
export const initial: Desk = {
  chats: [],
  categories: [],
  model: 'Qwen3.5-0.8B',
  theme: 'dark',
  system: '',
  speak: false,
  gpu: true,
  tools: [],
  workflows: [
    { name: 'Research a topic', prompt: 'Search for urbanization then take notes' },
    { name: 'Find on a page', prompt: 'Open wikipedia.org then find English' },
    { name: 'Get directions', prompt: 'Directions to ' },
    { name: 'Quick note', prompt: 'Take a note: ' },
    {
      name: 'Study notes',
      prompt: 'Turn the following into concise study notes with key terms and practice questions.\n\n',
    },
    { name: 'Write a message', prompt: 'Write a friendly, direct reply to the following message.\n\n' },
    {
      name: 'Review code',
      prompt: 'Check this code for correctness and explain each suggested change.\n\n',
    },
    {
      name: 'Build a plan',
      prompt: 'Create an action plan with priorities and next steps for this goal.\n\n',
    },
  ],
}
export function rename(chat: Chat, value: string) {
  const title = value.trim().slice(0, 200)
  return title ? { ...chat, title } : chat
}
export function branch(chat: Chat, id: string, index: number) {
  return {
    ...chat,
    id,
    title: ('Branch · ' + chat.title).slice(0, 200),
    pinned: false,
    messages: chat.messages.slice(0, index + 1),
  }
}
export function persistent(desk: Desk) {
  return { ...desk, chats: desk.chats.filter((c) => !c.temporary) }
}
export function removeCategory(desk: Desk, id: string) {
  return {
    ...desk,
    categories: desk.categories.filter((c) => c.id !== id),
    chats: desk.chats.map((c) => (c.folder === id ? { ...c, folder: '' } : c)),
  }
}
export function search(chats: Chat[], value: string) {
  const q = value.trim().toLocaleLowerCase()
  return chats.filter(
    (c) =>
      !c.temporary &&
      (!q ||
        c.title.toLocaleLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLocaleLowerCase().includes(q))),
  )
}
export function instructions(desk: Desk, chat: Chat) {
  return [desk.system, desk.categories.find((c) => c.id === chat.folder)?.instructions]
    .filter(Boolean)
    .join('\n\n')
}
export function task(text: string, tools: Tool[]) {
  const match = text.trim().match(/^@([\w-]+)\s+([\s\S]+)$/)
  const tool = match && tools.find((t) => t.name.toLowerCase() === match[1].toLowerCase())
  if (!tool || !match) return null
  return { tool, query: match[2].trim() }
}
export function validTool(t: Tool) {
  try {
    const u = new URL(t.endpoint)
    return (
      u.protocol === 'https:' &&
      !u.port &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) &&
      !/\.(local|localhost)$/i.test(u.hostname) &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      /^[a-z][\w-]{0,23}$/i.test(t.name) &&
      /^[\w.-]{1,100}$/.test(t.action) &&
      /^[a-z][\w-]{0,59}$/i.test(t.argument)
    )
  } catch {
    return false
  }
}
export function asMarkdown(chat: Chat) {
  return (
    '# ' +
    chat.title +
    '\n\n' +
    chat.messages
      .map((m) => '**' + (m.role === 'user' ? 'You' : 'X1 Chat') + '**\n\n' + m.content)
      .join('\n\n')
  )
}
