// Compare the Windows build with an authenticated, model-free release.
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import blocks from './patch-blocks.cjs'
import core from '../desktop/release.cjs'
const { version } = JSON.parse(readFileSync('package.json'))
const dir = resolve(process.argv[2] || 'dist-electron/' + version + '/update')
const name = 'X1-Chat-Update-' + version + '.exe'
const installer = readFileSync(join(dir,name))
const { version: baseVersion } = JSON.parse(readFileSync(new URL('./patch-base.json', import.meta.url),'utf8'))
const baseline = resolve(process.argv[4] || join(dir,'baseline'))
const manifest = JSON.parse(readFileSync(join(baseline,core.manifestName),'utf8'))
const base = core.authenticate(manifest,baseVersion,readFileSync('desktop/update-public.pem'))
const prior = readFileSync(join(baseline,base.update.name))
if (prior.length!==base.update.bytes || core.sha(prior)!==base.update.sha256) throw Error('Invalid baseline update')
if (installer.length>650*1024**2) throw Error('Model-free installer required')
const {parts,compressed}=blocks.buildPatch(installer,prior,file=>existsSync(join(dir,'win-unpacked',file)))
// Limit patch growth against the signed previous release.
// The framework migration replaces server modules instead of reusing their old bytes.
const budget=version==='2.0.2-beta.28' ? 18*1024**2 : Math.min(18*1024**2,base.patch.bytes+3*1024**2)
if (compressed.length>budget) throw Error('Patch exceeds the release budget: '+compressed.length+' > '+budget)
console.log('Verified baseline',baseVersion,'patch bytes',base.patch.bytes,'=>',compressed.length)
const patch = { name:'X1-Chat-Patch-' + version + '.gz', bytes:compressed.length, sha256:core.sha(compressed) }
const update = { name, bytes:installer.length, sha256:core.sha(installer) }
const release = { channel:core.channel, version, patch, update, parts }
if (Buffer.byteLength(JSON.stringify(release))>950000) throw Error('Manifest exceeds updater budget')
const test = join(dir,'reconstruction-' + process.pid + '.tmp')
try {
  if (!await core.rebuild(resolve(process.argv[3] || join(dir,'win-unpacked')), release, compressed, test))
    throw Error('Unmatched source file')
} finally { if (existsSync(test)) unlinkSync(test) }
writeFileSync(join(dir, patch.name),compressed)
writeFileSync(join(dir,'recipe.json'), JSON.stringify(release))
console.log('Verified reconstruction',update.bytes,'bytes from',patch.bytes,'download bytes and',parts.length,'ranges')
