import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import core from './updater-core.cjs'

const { compareVersions, isNewer, normalizeRelease, pickAsset, downloadFile } = core as unknown as {
  compareVersions: (a: string, b: string) => number
  isNewer: (a: string, b: string) => boolean
  normalizeRelease: (data: unknown) => {
    version: string
    notes: string
    assets: Array<{ name: string; url: string; size: number }>
  } | null
  pickAsset: (
    assets: Array<{ name: string; url: string; size?: number }>,
    platform?: string
  ) => { name: string; url: string } | null
  downloadFile: (
    url: string,
    destPath: string,
    onProgress?: (received: number, total: number) => void,
    redirects?: number,
    headers?: Record<string, string>
  ) => Promise<{ received: number; total: number }>
}

describe('updater version comparison', () => {
  it('compares major, minor, and patch versions', () => {
    expect(compareVersions('2.1.0', '2.0.0')).toBe(1)
    expect(compareVersions('2.0.0', '2.0.0')).toBe(0)
    expect(compareVersions('2.0.0', '2.0.1')).toBe(-1)
    expect(compareVersions('2.10.0', '2.9.9')).toBe(1)
    expect(compareVersions('3.0', '2.9.9')).toBe(1)
  })

  it('handles a leading v and pre-release tags', () => {
    expect(compareVersions('v2.1.0', '2.0.0')).toBe(1)
    expect(compareVersions('2.0.0-beta', '2.0.0')).toBe(-1)
    expect(compareVersions('2.0.0', '2.0.0-beta')).toBe(1)
  })

  it('isNewer only returns true for a newer version', () => {
    expect(isNewer('2.0.1', '2.0.0')).toBe(true)
    expect(isNewer('2.0.0', '2.0.0')).toBe(false)
    expect(isNewer('1.9.9', '2.0.0')).toBe(false)
  })
})

describe('updater release parsing', () => {
  it('normalizes a GitHub release response', () => {
    const release = normalizeRelease({
      tag_name: 'v2.1.0',
      body: 'Bug fixes',
      assets: [
        { name: 'X1-Chat-Setup-2.1.0.exe', browser_download_url: 'https://example.com/setup.exe', size: 123 },
        { name: 'latest.yml', browser_download_url: 'https://example.com/latest.yml', size: 1 },
      ],
    })
    expect(release).not.toBeNull()
    expect(release!.version).toBe('2.1.0')
    expect(release!.notes).toBe('Bug fixes')
    expect(release!.assets).toHaveLength(2)
  })

  it('normalizes a simple manifest response', () => {
    const release = normalizeRelease({
      version: 'v2.1.0',
      url: 'https://example.com/download/X1-Chat-Setup-2.1.0.exe',
      notes: 'Faster replies',
      size: 456,
    })
    expect(release).toEqual({
      version: '2.1.0',
      notes: 'Faster replies',
      assets: [{ name: 'X1-Chat-Setup-2.1.0.exe', url: 'https://example.com/download/X1-Chat-Setup-2.1.0.exe', size: 456 }],
    })
  })

  it('returns null for unknown payloads', () => {
    expect(normalizeRelease(null)).toBeNull()
    expect(normalizeRelease({ foo: 'bar' })).toBeNull()
  })
})

describe('updater asset selection', () => {
  const assets = [
    { name: 'X1-Chat-Setup-2.1.0.exe', url: 'https://example.com/setup.exe' },
    { name: 'X1-Chat-Setup-2.1.0.exe.blockmap', url: 'https://example.com/setup.exe.blockmap' },
    { name: 'X1-Chat-2.1.0.dmg', url: 'https://example.com/app.dmg' },
    { name: 'X1-Chat-2.1.0.AppImage', url: 'https://example.com/app.AppImage' },
  ]

  it('picks the installer per platform and ignores blockmaps', () => {
    expect(pickAsset(assets, 'win32')?.name).toBe('X1-Chat-Setup-2.1.0.exe')
    expect(pickAsset(assets, 'darwin')?.name).toBe('X1-Chat-2.1.0.dmg')
    expect(pickAsset(assets, 'linux')?.name).toBe('X1-Chat-2.1.0.AppImage')
  })

  it('returns null when no matching installer exists', () => {
    expect(pickAsset([assets[1]], 'win32')).toBeNull()
    expect(pickAsset([], 'linux')).toBeNull()
  })
})

describe('updater downloadFile', () => {
  const payload = Buffer.alloc(256 * 1024, 7)

  async function withServer(
    handler: http.RequestListener,
    run: (baseUrl: string) => Promise<void>
  ) {
    const server = http.createServer(handler)
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const address = server.address() as { port: number }
    try {
      await run(`http://127.0.0.1:${address.port}`)
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()))
    }
  }

  it('downloads a file with progress callbacks', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x1-updater-test-'))
    const dest = path.join(dir, 'update.exe')
    const progress: Array<{ received: number; total: number }> = []
    try {
      await withServer(
        (_req, res) => {
          res.writeHead(200, { 'Content-Length': String(payload.length) })
          res.end(payload)
        },
        async baseUrl => {
          const result = await downloadFile(`${baseUrl}/update.exe`, dest, (received, total) => {
            progress.push({ received, total })
          })
          expect(result).toEqual({ received: payload.length, total: payload.length })
        }
      )
      expect(fs.readFileSync(dest).equals(payload)).toBe(true)
      expect(progress.length).toBeGreaterThan(0)
      expect(progress[progress.length - 1].received).toBe(payload.length)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('rejects on HTTP errors and follows redirects', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x1-updater-test-'))
    const dest = path.join(dir, 'update.exe')
    try {
      await withServer(
        (req, res) => {
          if (req.url === '/missing') {
            res.writeHead(404)
            res.end('not found')
          } else if (req.url === '/redirect') {
            res.writeHead(302, { Location: '/file' })
            res.end()
          } else {
            res.writeHead(200, { 'Content-Length': String(payload.length) })
            res.end(payload)
          }
        },
        async baseUrl => {
          await expect(downloadFile(`${baseUrl}/missing`, dest)).rejects.toThrow('HTTP 404')
          const result = await downloadFile(`${baseUrl}/redirect`, dest)
          expect(result.received).toBe(payload.length)
        }
      )
      expect(fs.readFileSync(dest).equals(payload)).toBe(true)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})
