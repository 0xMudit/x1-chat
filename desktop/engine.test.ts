import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import engine from './engine.cjs'
import pkg from '../package.json'

describe('Windows installer model payload', () => {
  it('installs the engine without bundling model weights', () => {
    expect(pkg.build.extraResources.some(r => r.to === 'model')).toBe(false)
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
