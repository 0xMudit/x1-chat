import { verify } from 'node:crypto'
import beta from './beta.json'

export const REPO = 'https://github.com/0xMudit/x1-chat'
const key = '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAgSVzAWAMFSvYYpte+4bapfVzCWlorBEkMRa1w9n34GQ=\n-----END PUBLIC KEY-----'
const manifest = 'x1-win-x64-v1.json'

type Asset = { name: string; state: string; digest: string; size: number }
type Entry = { tag_name: string; draft: boolean; assets: Asset[] }

async function fromGitHub() {
  const opts = { next: { revalidate: 300 }, headers: { 'User-Agent': 'X1-Chat-Website' } }
  const feed = await fetch('https://api.github.com/repos/0xMudit/x1-chat/releases?per_page=50', opts)
  if (!feed.ok) return beta
  const list: Entry[] = await feed.json()
  const latest = list.filter(r => !r.draft && /^v\d+\.\d+\.\d+-beta\.\d+$/.test(r.tag_name)
    && r.assets.some(a => a.name === manifest && a.state === 'uploaded'))
    .sort((a,b) => b.tag_name.localeCompare(a.tag_name,'en',{numeric:true}))[0]
  if (!latest) return beta
  const version = latest.tag_name.slice(1)
  if (version.localeCompare(beta.version,'en',{numeric:true}) <= 0) return beta
  const response = await fetch(REPO + '/releases/download/v' + version + '/' + manifest, opts)
  if (!response.ok) return beta
  const { release, signature } = await response.json()
  if (!verify(null, Buffer.from(JSON.stringify(release)), key, Buffer.from(signature,'base64')) ||
      release.version !== version || release.channel !== 'x1-win-x64-v1') return beta
  for (const [kind, asset] of [['Setup',release.setup],['Update',release.update]]) {
    if (asset.name !== 'X1-Chat-' + kind + '-' + version + '.exe' ||
        !latest.assets.some(a => a.name === asset.name && a.state === 'uploaded' &&
          a.size === asset.bytes && a.digest === 'sha256:' + asset.sha256)) return beta
  }
  return { version, filename: String(release.setup.name), sha256: String(release.setup.sha256),
    bytes: Number(release.setup.bytes), update: release.update as typeof beta.update }
}

export async function getLatestRelease() {
  const info = await fromGitHub().catch(() => beta)
  const root = REPO + '/releases/download/v' + info.version + '/'
  return {
    ...info,
    downloadUrl: root + info.filename,
    updateUrl: root + info.update.name,
    sizeLabel: (info.bytes / 1048576).toFixed(1) + ' MiB',
    releaseUrl: REPO + '/releases/tag/v' + info.version,
  }
}
