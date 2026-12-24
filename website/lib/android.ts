import baseline from './android-beta.json'

type Asset = { name: string; size: number; state: string; digest?: string }
type Entry = { tag_name: string; draft: boolean; prerelease: boolean; assets: Asset[] }
const repo = 'https://github.com/0xMudit/x1-chat/releases'
const compare = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })

// The tag, filename, size and digest must all describe the same uploaded APK.
// The Android installer independently checks the package, signer and build number.
export function selectAndroid(entries: Entry[]) {
  let best = baseline
  for (const entry of entries) {
    if (entry.draft || !entry.prerelease || !Array.isArray(entry.assets)) continue
    const match = /^android-v(\d{1,4}\.\d{1,4}\.\d{1,4})-beta\.[1-9]\d{0,5}$/.exec(entry.tag_name)
    if (!match || compare(entry.tag_name, best.tag) <= 0) continue
    const version = match[1]
    const name = 'X1-Chat-' + version + '-Android-Beta.apk'
    const apk = entry.assets.find(a => a.name === name && a.state === 'uploaded')
    if (!apk || !Number.isSafeInteger(apk.size) || apk.size <= 0 || apk.size > 256 * 1024 * 1024 ||
        !apk.digest || !/^sha256:[a-f0-9]{64}$/.test(apk.digest)) continue
    best = { version, tag: entry.tag_name, bytes: apk.size, sha256: apk.digest.slice(7) }
  }
  return best
}

export async function getAndroid() {
  try {
    const response = await fetch('https://api.github.com/repos/0xMudit/x1-chat/releases?per_page=50', {
      next: { revalidate: 300 }, headers: { 'User-Agent': 'X1-Chat-Website' },
      signal: AbortSignal.timeout(8000)
    })
    if (response.ok) return selectAndroid(await response.json())
  } catch { /* Keep the verified public build available during GitHub outages. */ }
  return baseline
}

export function androidUrl(entry: typeof baseline) {
  return repo + '/download/' + entry.tag + '/X1-Chat-' + entry.version + '-Android-Beta.apk'
}
