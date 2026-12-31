const { createHash, verify } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { gunzipSync } = require('node:zlib')
const { isNewer } = require('./updater-core.cjs')

const versionPattern = /^\d+\.\d+\.\d+(?:-beta\.\d+)?$/
const repo = '0xMudit/x1-chat'
const channel = 'x1-win-x64-v1'
const manifestName = channel + '.json'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const rootURL = version => 'https://github.com/' + repo + '/releases/download/v' + version + '/'

function latest(releases, current, track=current.includes('-beta.')?'beta':'stable') {
  if (!Array.isArray(releases)) return
  return releases.filter(r => r && !r.draft && typeof r.tag_name === 'string' &&
    r.tag_name.startsWith('v') && versionPattern.test(r.tag_name.slice(1)) &&
    (track==='beta' || (!r.prerelease && !r.tag_name.includes('-'))) &&
    isNewer(r.tag_name, current) && r.assets?.some(a => a.name === manifestName && a.state === 'uploaded'))
    .map(r => r.tag_name.slice(1)).sort((a,b) => isNewer(a,b) ? -1 : isNewer(b,a) ? 1 : 0)[0]
}

function authenticate(envelope, version, key) {
  const { release, signature } = envelope
  if (!verify(null, Buffer.from(JSON.stringify(release)), key, Buffer.from(signature, 'base64'))) {
    throw Error('Update signature rejected')
  }
  if (release.channel !== channel || !versionPattern.test(version) || release.version !== version) {
    throw Error('Unexpected update version')
  }
  for (const [file, expected, limit] of [
    [release.update, 'X1-Chat-Update-' + version + '.exe', 650 * 1024 * 1024],
    [release.patch, 'X1-Chat-Patch-' + version + '.gz', 100 * 1024 * 1024],
  ]) {
    if (file.name !== expected || !Number.isSafeInteger(file.bytes) || file.bytes < 1 ||
        file.bytes > limit || !/^[a-f0-9]{64}$/.test(file.sha256)) throw Error('Invalid signed asset')
  }
  return release
}

async function fileHash(file) {
  const hash = createHash('sha256')
  for await (const bytes of fs.createReadStream(file,{highWaterMark:1024*1024})) hash.update(bytes)
  return hash.digest('hex')
}
async function validFile(file, expected) {
  try {
    const stat = await fs.promises.lstat(file)
    return stat.isFile() && stat.size === expected.bytes && await fileHash(file) === expected.sha256
  } catch { return false }
}

// Only read local, signed source ranges. No extracted paths are ever written.
async function rebuild(root, release, patch, output) {
  if (patch.length !== release.patch.bytes || sha(patch) !== release.patch.sha256) throw Error('Invalid patch')
  const literals = gunzipSync(patch, { maxOutputLength: 128 * 1024 * 1024 })
  let cursor = 0, total = 0
  const target = await fs.promises.open(output, 'wx')
  try {
    for (const [name, offset, length, hash] of release.parts) {
      if (!Number.isSafeInteger(length) || length < 1 || length > release.update.bytes - total ||
          !Number.isSafeInteger(offset) || offset < 0) throw Error('Invalid range')
      if (name === null) {
        if (cursor + length > literals.length) throw Error('Short patch')
        await target.writeFile(literals.subarray(cursor, cursor + length))
        cursor += length
      } else {
        if (!/^[\w .@/+()-]+$/.test(name) || name.split('/').some(p => !p || p === '.' || p === '..') ||
            name.toLowerCase().startsWith('resources/model/') || length > 4194304) throw Error('Unsafe patch input')
        const src = path.join(root, name)
        let data
        try {
          const input = await fs.promises.open(src, 'r')
          try {
            data = Buffer.alloc(length)
            const read = await input.read(data, 0, length, offset)
            if (read.bytesRead !== length) return false
          } finally { await input.close() }
        } catch { return false }
        if (sha(data) !== hash) return false
        await target.writeFile(data)
      }
      total += length
    }
    if (cursor !== literals.length || total !== release.update.bytes) throw Error('Incomplete patch')
  } finally { await target.close() }
  if (!await validFile(output, release.update)) throw Error('Rebuilt installer rejected')
  return true
}

module.exports = { repo, channel, manifestName, rootURL, latest, authenticate, sha, fileHash, validFile, rebuild }
