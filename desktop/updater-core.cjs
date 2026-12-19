// Helpers for the desktop auto-updater (no Electron imports, unit-testable).
const fs = require('node:fs')
const http = require('node:http')
const https = require('node:https')
const { URL } = require('node:url')

function parseVersion(v) {
  const clean = String(v || '').trim().replace(/^v/i, '')
  const [main, ...preParts] = clean.split('-')
  const nums = main.split('.').map(n => {
    const parsed = parseInt(n, 10)
    return Number.isFinite(parsed) ? parsed : 0
  })
  return { nums, pre: preParts.join('-') }
}

// Returns 1 if a > b, -1 if a < b, 0 if equal.
function compareVersions(a, b) {
  const va = parseVersion(a)
  const vb = parseVersion(b)
  const len = Math.max(va.nums.length, vb.nums.length)
  for (let i = 0; i < len; i++) {
    const x = va.nums[i] || 0
    const y = vb.nums[i] || 0
    if (x > y) return 1
    if (x < y) return -1
  }
  // A pre-release (2.0.0-beta) is older than the final release (2.0.0).
  if (va.pre && !vb.pre) return -1
  if (!va.pre && vb.pre) return 1
  if (va.pre && vb.pre) {
    const a = va.pre.split('.'), b = vb.pre.split('.')
    for (let i = 0; i < Math.max(a.length,b.length); i++) {
      if (a[i] === b[i]) continue
      if (a[i] === undefined) return -1
      if (b[i] === undefined) return 1
      const numericA = /^\d+$/.test(a[i]), numericB = /^\d+$/.test(b[i])
      if (numericA !== numericB) return numericA ? -1 : 1
      if (numericA) return BigInt(a[i]) > BigInt(b[i]) ? 1 : -1
      return a[i] > b[i] ? 1 : -1
    }
  }
  return 0
}

function isNewer(latest, current) {
  return compareVersions(latest, current) > 0
}

// Accepts either the GitHub "releases/latest" JSON or a simple manifest:
// { "version": "2.1.0", "url": "https://.../X1-Chat-Setup.exe", "notes": "..." }
function normalizeRelease(data) {
  if (!data || typeof data !== 'object') return null

  if (typeof data.version === 'string' && typeof data.url === 'string') {
    const name = data.url.split('/').pop().split('?')[0] || 'X1-Chat-Update'
    return {
      version: data.version.trim().replace(/^v/i, ''),
      notes: typeof data.notes === 'string' ? data.notes : '',
      assets: [{ name, url: data.url, size: Number(data.size) || 0 }],
    }
  }

  if (typeof data.tag_name === 'string' && Array.isArray(data.assets)) {
    return {
      version: data.tag_name.trim().replace(/^v/i, ''),
      notes: typeof data.body === 'string' ? data.body : '',
      assets: data.assets
        .filter(a => a && typeof a.browser_download_url === 'string' && typeof a.name === 'string')
        .map(a => ({ name: a.name, url: a.browser_download_url, size: Number(a.size) || 0 })),
    }
  }

  return null
}

function pickAsset(assets, platform = process.platform) {
  if (!Array.isArray(assets)) return null
  const list = assets.filter(a => a && a.url && a.name && !a.name.endsWith('.blockmap'))
  if (platform === 'win32') {
    return (
      list.find(a => /\.exe$/i.test(a.name) && /setup/i.test(a.name)) ||
      list.find(a => /\.exe$/i.test(a.name)) ||
      null
    )
  }
  if (platform === 'darwin') {
    return list.find(a => /\.(dmg|zip)$/i.test(a.name)) || null
  }
  return list.find(a => /\.AppImage$/i.test(a.name)) || null
}

// Streams a URL to destPath, following redirects and reporting progress.
// Resolves with { received, total }; rejects on HTTP errors or a short download.
function downloadFile(url, destPath, onProgress = () => {}, redirects = 0, headers = {}) {
  return new Promise((resolve, reject) => {
    let parsed
    try { parsed = new URL(url) } catch { reject(new Error('Invalid download URL')); return }
    if (!/^https?:$/.test(parsed.protocol)) { reject(new Error('Unsupported download URL')); return }
    const client = parsed.protocol === 'https:' ? https : http
    const req = client.get(parsed, { headers }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume()
        if (redirects >= 5) { reject(new Error('Too many redirects')); return }
        resolve(
          downloadFile(
            new URL(res.headers.location, url).toString(),
            destPath,
            onProgress,
            redirects + 1,
            headers
          )
        )
        return
      }
      if (res.statusCode !== 200) {
        res.resume()
        reject(new Error(`Download failed with HTTP ${res.statusCode}`))
        return
      }
      const total = Number(res.headers['content-length']) || 0
      let received = 0
      const out = fs.createWriteStream(destPath)
      let lastReport = 0
      let settled = false

      const fail = err => {
        if (settled) return
        settled = true
        res.destroy()
        out.destroy()
        reject(err)
      }

      const report = force => {
        const now = Date.now()
        if (!force && now - lastReport < 100) return
        lastReport = now
        try { onProgress(received, total) } catch {}
      }

      res.on('data', chunk => {
        received += chunk.length
        report(false)
      })
      res.on('error', fail)
      res.on('aborted', () => fail(new Error('Download was interrupted')))
      out.on('error', fail)
      res.pipe(out)
      out.on('finish', () => {
        if (settled) return
        settled = true
        if (total && received !== total) {
          reject(new Error('Download was incomplete'))
          return
        }
        report(true)
        resolve({ received, total: total || received })
      })
    })
    req.on('error', reject)
  })
}

module.exports = {
  parseVersion,
  compareVersions,
  isNewer,
  normalizeRelease,
  pickAsset,
  downloadFile,
}
