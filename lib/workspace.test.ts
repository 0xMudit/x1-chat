import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const VALID_UUID_1 = '11111111-1111-1111-1111-111111111111'
const VALID_UUID_2 = '22222222-2222-2222-2222-222222222222'
const VALID_SKILL = {
  id: 'my-summary',
  group: 'Mine' as const,
  name: 'Summary',
  instruction: 'Summarize clearly in three bullets.',
}
const VALID_PROMPT = {
  chat: 'chat-1',
  text: 'Explain recursion step by step',
  uses: 3,
}

type Deferred<T> = {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason?: unknown) => void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function jsonResponse(body: unknown, ok = true, status = ok ? 200 : 500): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as Response
}

async function flushMicrotasks(turns = 5) {
  for (let i = 0; i < turns; i++) {
    await Promise.resolve()
  }
}

async function loadWorkspace() {
  return import('./workspace')
}

async function hydrateWorkspace(
  ws: Awaited<ReturnType<typeof loadWorkspace>>,
  fetchMock: ReturnType<typeof vi.fn>,
  payload: Record<string, unknown> = {},
) {
  fetchMock.mockResolvedValueOnce(jsonResponse(payload))
  await ws.fetchDesk()
}

describe('workspace hydration and save queue', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let windowTarget: EventTarget

  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    fetchMock = vi.fn()
    windowTarget = new EventTarget()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('window', windowTarget)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  describe('fetchDesk()', () => {
    it('keeps defaults when the server returns {} and deduplicates subsequent calls', async () => {
      const ws = await loadWorkspace()
      fetchMock.mockResolvedValueOnce(jsonResponse({}))

      await ws.fetchDesk()
      await ws.fetchDesk()

      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(fetchMock).toHaveBeenCalledWith('/api/workspace')
      expect(ws.useDesk.getState()).toEqual(ws.defaults)
    })

    it('ignores unknown keys, wrong types, nulls, and array/object shape mismatches', async () => {
      const ws = await loadWorkspace()
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          unknownKey: 'ignored',
          accent: 123,
          compact: 'true',
          font: '18',
          idle: null,
          mode: ['Balanced'],
          tabs: { not: 'an-array' },
          drafts: ['not-an-object'],
          folders: 'Work',
          pins: ['chat-1/0'],
          notes: 42,
          collapsedGroups: { a: true },
          templates: 'single',
          reminders: { id: VALID_UUID_1 },
          snippets: 99,
          skills: {},
          memories: 'invalid',
          promptHistory: { chat: 'c', text: 'invalid shape', uses: 1 },
          meter: 'not-an-object',
          speed: 'fast',
          followWake: 1,
        }),
      )

      await ws.fetchDesk()
      const state = ws.useDesk.getState()

      expect(state).toEqual(ws.defaults)
      expect('unknownKey' in state).toBe(false)
    })

    it('applies valid values and normalizes filtered collections', async () => {
      const ws = await loadWorkspace()
      const meter = {
        month: '2026-12',
        calls: 4,
        input: 120,
        output: 240,
        limit: 100,
        price: 1.5,
        budget: 10,
      }
      const tabs = [
        'temp-ignored',
        't0',
        't1',
        't2',
        't3',
        't4',
        't5',
        't6',
        't7',
        't8',
        't8',
        123,
        'x'.repeat(101),
      ]
      const templates = [
        '',
        '   ',
        'a'.repeat(501),
        123,
        ...Array.from({ length: 22 }, (_, i) => `template-${i}`),
      ]
      const reminders = [
        null,
        { id: 'bad-id', at: 1000, title: 'Bad id', shown: false },
        { id: VALID_UUID_1, at: 0, title: 'Bad time', shown: false },
        { id: VALID_UUID_1, at: 1000, title: 'x'.repeat(161), shown: false },
        { id: VALID_UUID_1, at: 1000, title: 'Valid with task', shown: false, task: 'run check' },
        { id: VALID_UUID_2, at: 2000, title: 'Invalid task cleared', shown: true, task: 'z'.repeat(501) },
      ]
      const memories = [
        { chat: 'temp-1', key: 'Preference', text: 'Skip temp chats' },
        { chat: 'chat-1', key: 'Preference', text: 'x'.repeat(241) },
        { chat: 'chat-1', key: 'Language', text: 'English' },
      ]
      const skills = [
        VALID_SKILL,
        { ...VALID_SKILL, id: 'bad-prefix' },
        { ...VALID_SKILL, group: 'Built-in' },
      ]

      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          reviewMemory: true,
          autoLocal: true,
          accent: 'ocean',
          compact: true,
          font: 18,
          mode: 'Focused',
          speed: 1.25,
          voice: 'Nova',
          idle: 15,
          meter,
          tabs,
          templates,
          reminders,
          snippets: ['ok', 's'.repeat(12001), 42],
          skills,
          categories: ['Research', '   '],
          folders: { 'chat-1': 'Work', 'chat-2': 'Research' },
          collapsedGroups: ['recent', 7],
          drafts: { 'chat-1': 'saved draft' },
          pins: { 'chat-1/0': true },
          notes: { 'p:Work': 'Be concise' },
          parents: { 'chat-2': 'chat-1' },
          flows: { 'chat-1': 'main' },
          prompts: { 'chat-1': 'Custom prompt' },
          memories,
          promptHistory: [
            VALID_PROMPT,
            { chat: 'temp-1', text: 'Explain closures clearly', uses: 1 },
            { chat: 'chat-1', text: 'Explain closures clearly', uses: 0 },
          ],
        }),
      )

      await ws.fetchDesk()
      const state = ws.useDesk.getState()

      expect(state.reviewMemory).toBe(true)
      expect(state.autoLocal).toBe(true)
      expect(state.accent).toBe('ocean')
      expect(state.compact).toBe(true)
      expect(state.font).toBe(18)
      expect(state.mode).toBe('Focused')
      expect(state.speed).toBe(1.25)
      expect(state.voice).toBe('Nova')
      expect(state.idle).toBe(15)
      expect(state.meter).toEqual(meter)
      expect(state.tabs).toEqual(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'])
      expect(state.templates).toHaveLength(20)
      expect(state.templates[0]).toBe('template-2')
      expect(state.templates[19]).toBe('template-21')
      expect(state.reminders).toEqual([
        { id: VALID_UUID_1, at: 1000, title: 'Valid with task', shown: false, task: 'run check' },
        { id: VALID_UUID_2, at: 2000, title: 'Invalid task cleared', shown: true, task: undefined },
      ])
      expect(state.snippets).toEqual(['ok'])
      expect(state.skills).toEqual([VALID_SKILL])
      expect(state.categories).toEqual(['Research', 'Work'])
      expect(state.folders).toEqual({ 'chat-1': 'Work', 'chat-2': 'Research' })
      expect(state.collapsedGroups).toEqual(['recent'])
      expect(state.drafts).toEqual({ 'chat-1': 'saved draft' })
      expect(state.pins).toEqual({ 'chat-1/0': true })
      expect(state.notes).toEqual({ 'p:Work': 'Be concise' })
      expect(state.parents).toEqual({ 'chat-2': 'chat-1' })
      expect(state.flows).toEqual({ 'chat-1': 'main' })
      expect(state.prompts).toEqual({ 'chat-1': 'Custom prompt' })
      expect(state.memories).toEqual([{ chat: 'chat-1', key: 'Language', text: 'English' }])
      expect(state.promptHistory).toEqual([VALID_PROMPT])
    })

    it('migrates eligible Question memories into promptHistory when promptHistory is omitted', async () => {
      const ws = await loadWorkspace()
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          memories: [
            { chat: 'chat-1', key: 'Question', text: 'How do binary trees stay balanced?' },
            { chat: 'chat-2', key: 'Language', text: 'English' },
          ],
        }),
      )

      await ws.fetchDesk()

      expect(ws.useDesk.getState().promptHistory).toEqual([
        { chat: 'chat-1', text: 'How do binary trees stay balanced?', uses: 1 },
      ])
    })

    it('rejects on non-OK HTTP responses and allows retrying afterwards', async () => {
      const ws = await loadWorkspace()
      fetchMock.mockResolvedValueOnce(jsonResponse({}, false, 503))

      await expect(ws.fetchDesk()).rejects.toThrow('Settings unavailable')

      fetchMock.mockResolvedValueOnce(jsonResponse({ accent: 'forest' }))
      await ws.fetchDesk()

      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(ws.useDesk.getState().accent).toBe('forest')
    })
  })

  describe('saveDesk()', () => {
    it('updates local state but skips PUT requests until fetchDesk() has hydrated', async () => {
      const ws = await loadWorkspace()

      ws.saveDesk({ accent: 'ocean' })
      await flushMicrotasks()

      expect(ws.useDesk.getState().accent).toBe('ocean')
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('sends full state as JSON with the right headers on zero-delay save', async () => {
      const ws = await loadWorkspace()
      await hydrateWorkspace(ws, fetchMock)
      fetchMock.mockResolvedValueOnce(jsonResponse({}))

      ws.saveDesk({ accent: 'forest', compact: true })
      await flushMicrotasks()

      expect(fetchMock).toHaveBeenCalledTimes(2)
      const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit]
      expect(url).toBe('/api/workspace')
      expect(init.method).toBe('PUT')
      expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
      expect(init.keepalive).toBe(true)
      expect(JSON.parse(init.body as string)).toEqual(ws.useDesk.getState())
      expect(JSON.parse(init.body as string)).toMatchObject({ accent: 'forest', compact: true })
    })

    it('debounces rapid delayed saves and flushes the latest state once', async () => {
      const ws = await loadWorkspace()
      await hydrateWorkspace(ws, fetchMock)
      fetchMock.mockResolvedValueOnce(jsonResponse({}))

      ws.saveDesk({ accent: 'first' }, 150)
      vi.advanceTimersByTime(100)
      ws.saveDesk({ accent: 'second', font: 20 }, 150)
      vi.advanceTimersByTime(149)

      expect(fetchMock).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(1)
      await flushMicrotasks()

      expect(fetchMock).toHaveBeenCalledTimes(2)
      const payload = JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string)
      expect(payload).toMatchObject({ accent: 'second', font: 20 })
    })

    it('cancels a pending delayed save when a zero-delay save runs', async () => {
      const ws = await loadWorkspace()
      await hydrateWorkspace(ws, fetchMock)
      fetchMock.mockResolvedValueOnce(jsonResponse({}))

      ws.saveDesk({ accent: 'delayed' }, 200)
      ws.saveDesk({ accent: 'immediate' }, 0)
      await flushMicrotasks()

      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string)).toMatchObject({
        accent: 'immediate',
      })

      vi.advanceTimersByTime(500)
      await flushMicrotasks()
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    it('serializes writes so the second PUT waits for the first to finish', async () => {
      const ws = await loadWorkspace()
      await hydrateWorkspace(ws, fetchMock)

      const first = deferred<Response>()
      const second = deferred<Response>()
      fetchMock.mockImplementationOnce(() => first.promise)
      fetchMock.mockImplementationOnce(() => second.promise)

      ws.saveDesk({ accent: 'step-1' })
      ws.saveDesk({ accent: 'step-2' })
      await flushMicrotasks()

      // First PUT is in flight; second must not have started yet.
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string).accent).toBe('step-1')

      first.resolve(jsonResponse({}))
      await flushMicrotasks()

      expect(fetchMock).toHaveBeenCalledTimes(3)
      expect(JSON.parse((fetchMock.mock.calls[2][1] as RequestInit).body as string).accent).toBe('step-2')

      second.resolve(jsonResponse({}))
      await flushMicrotasks()
    })

    it('sets keepalive only when serialized body length is strictly below 20000', async () => {
      const ws = await loadWorkspace()
      await hydrateWorkspace(ws, fetchMock)
      fetchMock.mockResolvedValueOnce(jsonResponse({}))
      fetchMock.mockResolvedValueOnce(jsonResponse({}))

      const baseLength = JSON.stringify({ ...ws.useDesk.getState(), device: '' }).length
      const padBelow = 19999 - baseLength
      const padAtThreshold = 20000 - baseLength

      ws.saveDesk({ device: 'a'.repeat(padBelow) })
      await flushMicrotasks()
      const belowInit = fetchMock.mock.calls[1][1] as RequestInit
      expect((belowInit.body as string).length).toBe(19999)
      expect(belowInit.keepalive).toBe(true)

      ws.saveDesk({ device: 'a'.repeat(padAtThreshold) })
      await flushMicrotasks()
      const thresholdInit = fetchMock.mock.calls[2][1] as RequestInit
      expect((thresholdInit.body as string).length).toBe(20000)
      expect(thresholdInit.keepalive).toBe(false)
    })

    it('dispatches x1-save-error on non-OK PUT responses and keeps the queue usable', async () => {
      const ws = await loadWorkspace()
      await hydrateWorkspace(ws, fetchMock)

      const onError = vi.fn()
      windowTarget.addEventListener('x1-save-error', onError)
      fetchMock.mockResolvedValueOnce(jsonResponse({}, false, 500))
      fetchMock.mockResolvedValueOnce(jsonResponse({}))

      ws.saveDesk({ accent: 'fails' })
      await flushMicrotasks()

      expect(onError).toHaveBeenCalledTimes(1)

      ws.saveDesk({ accent: 'recovers' })
      await flushMicrotasks()

      expect(fetchMock).toHaveBeenCalledTimes(3)
      expect(onError).toHaveBeenCalledTimes(1)
      expect(JSON.parse((fetchMock.mock.calls[2][1] as RequestInit).body as string).accent).toBe('recovers')
    })
  })

  describe('draft() and forget()', () => {
    it('truncates drafts at 100000 characters and saves after the 160ms debounce', async () => {
      const ws = await loadWorkspace()
      await hydrateWorkspace(ws, fetchMock)
      fetchMock.mockResolvedValueOnce(jsonResponse({}))

      ws.draft('chat-1', 'x'.repeat(100025))
      expect(ws.useDesk.getState().drafts['chat-1']).toHaveLength(100000)
      expect(fetchMock).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(159)
      expect(fetchMock).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(1)
      await flushMicrotasks()

      expect(fetchMock).toHaveBeenCalledTimes(2)
      const payload = JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string)
      expect(payload.drafts['chat-1']).toHaveLength(100000)
    })

    it('clears a draft and saves immediately when text is empty', async () => {
      const ws = await loadWorkspace()
      await hydrateWorkspace(ws, fetchMock, { drafts: { 'chat-1': 'pending', 'chat-2': 'keep' } })
      fetchMock.mockResolvedValueOnce(jsonResponse({}))

      ws.draft('chat-1', '')
      await flushMicrotasks()

      expect(ws.useDesk.getState().drafts).toEqual({ 'chat-2': 'keep' })
      expect(fetchMock).toHaveBeenCalledTimes(2)
      const payload = JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string)
      expect(payload.drafts).toEqual({ 'chat-2': 'keep' })
    })

    it('does not store or save drafts for temp-chat ids', async () => {
      const ws = await loadWorkspace()
      await hydrateWorkspace(ws, fetchMock)

      ws.draft('temp-42', 'ephemeral text')
      vi.advanceTimersByTime(500)
      await flushMicrotasks()

      expect(ws.useDesk.getState().drafts['temp-42']).toBeUndefined()
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('forget() removes folder, pin, draft, tab, promptHistory, and memory entries for the chat', async () => {
      const ws = await loadWorkspace()
      await hydrateWorkspace(ws, fetchMock, {
        tabs: ['chat-1', 'chat-2'],
        folders: { 'chat-1': 'Work', 'chat-2': 'Personal' },
        pins: { 'chat-1/0': true, 'chat-1/2': true, 'chat-10/0': true, 'chat-2/0': true },
        drafts: { 'chat-1': 'unsent', 'chat-2': 'keep' },
        promptHistory: [
          { chat: 'chat-1', text: 'Explain graphs step by step', uses: 2 },
          { chat: 'chat-2', text: 'Explain heaps step by step', uses: 1 },
        ],
        memories: [
          { chat: 'chat-1', key: 'Preference', text: 'Prefer short replies' },
          { chat: 'chat-2', key: 'Language', text: 'English' },
        ],
      })
      fetchMock.mockResolvedValueOnce(jsonResponse({}))

      ws.forget('chat-1')
      await flushMicrotasks()

      const state = ws.useDesk.getState()
      expect(state.tabs).toEqual(['chat-2'])
      expect(state.folders).toEqual({ 'chat-2': 'Personal' })
      expect(state.pins).toEqual({ 'chat-10/0': true, 'chat-2/0': true })
      expect(state.drafts).toEqual({ 'chat-2': 'keep' })
      expect(state.promptHistory).toEqual([
        { chat: 'chat-2', text: 'Explain heaps step by step', uses: 1 },
      ])
      expect(state.memories).toEqual([{ chat: 'chat-2', key: 'Language', text: 'English' }])

      expect(fetchMock).toHaveBeenCalledTimes(2)
      const payload = JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string)
      expect(payload.folders).toEqual({ 'chat-2': 'Personal' })
      expect(payload.pins).toEqual({ 'chat-10/0': true, 'chat-2/0': true })
      expect(payload.drafts).toEqual({ 'chat-2': 'keep' })
    })
  })
})
