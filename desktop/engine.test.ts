import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import engine from './engine.cjs'
import pkg from '../package.json'

describe('Windows installer model payload', () => {
  it('keeps both GGUF files in the main archive with the engine', () => {
    const model = pkg.build.extraResources.find(resource => resource.to === 'model')
    expect(model?.filter).toEqual([
      'Qwen3.5-0.8B-Heretic-Uncensored.Q4_K_M.gguf',
      'Qwen3.5-0.8B-Heretic-Uncensored.mmproj-Q8_0.gguf',
    ])
    expect(pkg.build.nsis.preCompressedFileExtensions).not.toContain('.gguf')
    expect(pkg.build.extraResources.some(resource => resource.to === 'engine')).toBe(true)
  })

  it('reports a missing model or vision projector before starting inference', () => {
    const dir = mkdtempSync(join(tmpdir(), 'x1-missing-'))
    try {
      const start = () => engine.launchEngine(dir, dir, 0)
      expect(start).toThrow('built-in model is missing')
      mkdirSync(join(dir, 'model'))
      writeFileSync(join(dir, 'model', 'Qwen3.5-0.8B-Heretic-Uncensored.Q4_K_M.gguf'), '')
      expect(start).toThrow('built-in model is missing')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
