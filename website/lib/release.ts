import { verify } from 'node:crypto'
import beta from './beta.json'

export const REPO = 'https://github.com/0xMudit/x1-chat'
const key = '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAgSVzAWAMFSvYYpte+4bapfVzCWlorBEkMRa1w9n34GQ=\n-----END PUBLIC KEY-----'
const manifest = 'x1-win-x64-v1.json'

type Asset = { name: string; state: string; digest: string; size: number }
type Entry = { tag_name: string; draft: boolean; prerelease: boolean; assets: Asset[] }

export function candidate(list: Entry[], stable: boolean) {
  return list.filter(r => !r.draft &&
    (stable ? r.prerelease === false && /^v\d+\.\d+\.\d+$/.test(r.tag_name)
      : /^v\d+\.\d+\.\d+-beta\.\d+$/.test(r.tag_name)) &&
    r.assets.some(a => a.name === manifest && a.state === 'uploaded'))
    .sort((a,b) => b.tag_name.localeCompare(a.tag_name,'en',{numeric:true}))[0]
}

async function fromGitHub(stable: boolean) {
  const opts = { next: { revalidate: 300 }, headers: { 'User-Agent': 'X1-Chat-Website' } }
  const feed = await fetch('https://api.github.com/repos/0xMudit/x1-chat/releases?per_page=100', opts)
  if (!feed.ok) return null
  const latest = candidate(await feed.json(),stable)
  if (!latest) return null
  const version = latest.tag_name.slice(1)
  if (!stable && version.localeCompare(beta.version,'en',{numeric:true}) <= 0) return null
  const response = await fetch(REPO + '/releases/download/v' + version + '/' + manifest, opts)
  if (!response.ok) return null
  const { release, signature } = await response.json()
  if (!verify(null, Buffer.from(JSON.stringify(release)), key, Buffer.from(signature,'base64')) ||
      release.version !== version || release.channel !== 'x1-win-x64-v1') return null
  for (const [kind, asset] of [['Setup',release.setup],['Update',release.update]]) {
    if (!Number.isSafeInteger(asset.bytes) || asset.bytes < 1 || !/^[a-f0-9]{64}$/.test(asset.sha256) ||
        asset.name !== 'X1-Chat-' + kind + '-' + version + '.exe' ||
        !latest.assets.some(a => a.name === asset.name && a.state === 'uploaded' &&
          a.size === asset.bytes && a.digest === 'sha256:' + asset.sha256)) return null
  }
  return { version, filename: String(release.setup.name), sha256: String(release.setup.sha256),
    bytes: Number(release.setup.bytes), update: release.update as typeof beta.update }
}

function links(info: typeof beta) {
  const root = REPO + '/releases/download/v' + info.version + '/'
  return {
    ...info,
    downloadUrl: root + info.filename,
    updateUrl: root + info.update.name,
    sizeLabel: (info.bytes / 1048576).toFixed(1) + ' MiB',
    releaseUrl: REPO + '/releases/tag/v' + info.version,
  }
}

export async function getLatestRelease() {
  return links(await fromGitHub(false).catch(() => null) ?? beta)
}

export async function getLatestStable() {
  const info = await fromGitHub(true).catch(() => null)
  return info ? links(info) : null
}
