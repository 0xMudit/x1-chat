import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { NextRequest } from 'next/server'
import { GET } from '@/app/api/modelinfo/route'

let dir: string
let originalActiveModel: string | undefined

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x1chat-modelinfo-'))
  originalActiveModel = process.env.X1_ACTIVE_MODEL
  delete process.env.X1_ACTIVE_MODEL
})

afterEach(() => {
  if (originalActiveModel === undefined) delete process.env.X1_ACTIVE_MODEL
  else process.env.X1_ACTIVE_MODEL = originalActiveModel
  fs.rmSync(dir, { recursive: true, force: true })
})

function request(query = '') {
  return new NextRequest(`http://localhost/api/modelinfo${query}`)
}

function setActiveModelFile(value: string) {
  const file = path.join(dir, 'active-model')
  fs.writeFileSync(file, value, 'utf8')
  process.env.X1_ACTIVE_MODEL = file
}

describe('GET /api/modelinfo', () => {
  it('returns details for the default active model and trims whitespace', async () => {
    const res = await GET(request('?name=%20Qwen3.5-0.8B%20'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      details: {
        family: 'Qwen3.5 · Heretic Uncensored',
        parameter_size: '0.8B',
        quantization_level: 'Q4_K_M · Q8_0 vision',
        format: 'GGUF',
      },
    })
  })

  it('returns 400 for missing, blank, unknown, or inactive model names', async () => {
    for (const query of ['', '?name=', '?name=%20%20', '?name=Unknown-1B', '?name=Qwen3.5-2B']) {
      const res = await GET(request(query))
      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: 'Unknown local model' })
    }
  })

  it('returns text-only details when a non-default catalog model is active and rejects the default', async () => {
    setActiveModelFile('Qwen3.5-2B')

    const active = await GET(request('?name=Qwen3.5-2B'))
    expect(active.status).toBe(200)
    expect(await active.json()).toEqual({
      details: {
        family: 'Qwen3.5',
        parameter_size: '2B',
        quantization_level: 'Q4_K_M · Text only',
        format: 'GGUF',
      },
    })

    const inactiveDefault = await GET(request('?name=Qwen3.5-0.8B'))
    expect(inactiveDefault.status).toBe(400)
    expect(await inactiveDefault.json()).toEqual({ error: 'Unknown local model' })
  })

  it('falls back to the default model when X1_ACTIVE_MODEL is missing or invalid', async () => {
    process.env.X1_ACTIVE_MODEL = path.join(dir, 'does-not-exist')
    expect((await GET(request('?name=Qwen3.5-0.8B'))).status).toBe(200)

    setActiveModelFile('not-in-catalog')
    expect((await GET(request('?name=Qwen3.5-0.8B'))).status).toBe(200)
    expect((await GET(request('?name=not-in-catalog'))).status).toBe(400)
  })
})
