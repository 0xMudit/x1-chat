import { afterEach, expect, it, vi } from 'vitest'
import { GET } from './route'
import pkg from '@/package.json'

afterEach(() => { vi.unstubAllGlobals() })

it('reports current Ollama connectivity and the installed version without caching', async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(new Response('{}'))
  vi.stubGlobal('fetch', fetch)
  const offline = await GET()
  expect(offline.status).toBe(503)
  expect(await offline.json()).toMatchObject({ status: 'unavailable', errorCount: 1 })
  const online = await GET()
  expect(online.status).toBe(200)
  expect(online.headers.get('Cache-Control')).toBe('no-store')
  expect(await online.json()).toMatchObject({ version: pkg.version, ollama: 'connected', errorCount: 0 })
  expect(fetch).toHaveBeenCalledTimes(2)
})
