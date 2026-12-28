import { describe, expect, it } from 'vitest'
import {
  STARTUP_BENCHMARKS,
  createStartupBenchmarkReport,
  detectDiskType,
  detectWindowsBuild,
} from './verify-installed.mjs'

describe('STARTUP_BENCHMARKS', () => {
  it('defines cold_launch, warm_launch, and tray_restore scenarios', () => {
    expect(Object.keys(STARTUP_BENCHMARKS)).toEqual([
      'cold_launch',
      'warm_launch',
      'tray_restore',
    ])

    for (const [key, spec] of Object.entries(STARTUP_BENCHMARKS)) {
      expect(spec.id).toBe(key)
      expect(spec.name).toBeTruthy()
      expect(spec.description).toBeTruthy()
      expect(spec.preconditions.length).toBeGreaterThan(0)
      expect(spec.endEvent).toBe('first useful answer')
    }

    expect(STARTUP_BENCHMARKS.cold_launch.startEvent).toBe('shortcut click')
    expect(STARTUP_BENCHMARKS.warm_launch.startEvent).toBe('shortcut click')
    expect(STARTUP_BENCHMARKS.tray_restore.startEvent).toBe('tray click')
  })
})

describe('createStartupBenchmarkReport', () => {
  it('builds a JSON-serializable report with benchmark metadata and environment fields', () => {
    const report = createStartupBenchmarkReport({
      benchmark: 'cold_launch',
      appVersion: '2.0.2-beta.17',
      windowsBuild: '10.0.26100',
      diskType: 'SSD',
      installedModel: 'Qwen3.5-0.8B',
      downloadsNeeded: true,
      timings: { firstUsefulAnswerMs: 4200 },
    })

    const parsed = JSON.parse(JSON.stringify(report))
    expect(parsed.schemaVersion).toBe(1)
    expect(typeof parsed.recordedAt).toBe('string')
    expect(parsed.benchmark.id).toBe('cold_launch')
    expect(parsed.benchmark.startEvent).toBe('shortcut click')
    expect(parsed.benchmark.endEvent).toBe('first useful answer')
    expect(parsed.environment).toEqual({
      appVersion: '2.0.2-beta.17',
      windowsBuild: '10.0.26100',
      diskType: 'SSD',
      installedModel: 'Qwen3.5-0.8B',
      downloadsNeeded: true,
    })
    expect(parsed.timings).toEqual({ firstUsefulAnswerMs: 4200 })
  })

  it('defaults missing environment fields safely', () => {
    const report = createStartupBenchmarkReport({ benchmark: 'tray_restore' })
    expect(report.environment).toEqual({
      appVersion: null,
      windowsBuild: 'unknown',
      diskType: 'unknown',
      installedModel: null,
      downloadsNeeded: false,
    })
    expect(report.timings).toEqual({})
  })

  it('rejects unknown benchmark names', () => {
    expect(() => createStartupBenchmarkReport({ benchmark: 'invalid_mode' })).toThrow(
      /Unknown startup benchmark/
    )
    expect(() => createStartupBenchmarkReport({ benchmark: 'toString' })).toThrow(
      /Unknown startup benchmark/
    )
  })
})

describe('environment detection helpers', () => {
  it('returns non-empty strings without throwing', () => {
    expect(typeof detectWindowsBuild()).toBe('string')
    expect(detectWindowsBuild().length).toBeGreaterThan(0)
    expect(typeof detectDiskType('')).toBe('string')
    expect(detectDiskType('')).toBe('unknown')
  })
})
