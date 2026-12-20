// The update is a stored ZIP inside NSIS. Keep headers, app code, signatures
// and all short files. Reuse large runtime blocks at their original offsets.
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import core from '../desktop/release.cjs'
const { version } = JSON.parse(readFileSync('package.json'))
const dir = resolve(process.argv[2] || 'dist-electron/' + version + '/update')
const name = 'X1-Chat-Update-' + version + '.exe'
const installer = readFileSync(join(dir,name))
const parts = [], raw = []
const header = Buffer.from([80,75,3,4])
let cursor = 0, offset = 0, model = false
function flush(stop) {
  if (cursor < stop) {
    raw.push(installer.subarray(cursor,stop))
    parts.push([null,0,stop-cursor])
    cursor = stop
  }
}
while ((offset = installer.indexOf(header,offset)) !== -1) {
  const start = offset
  offset += 4
  if (start + 30 > installer.length || installer.readUInt16LE(start+8) !== 0) continue
  const length = installer.readUInt32LE(start+18)
  const n = installer.readUInt16LE(start+26)
  const data = start + 30 + n + installer.readUInt16LE(start+28)
  if (length !== installer.readUInt32LE(start+22) || data + length > installer.length || n > 512) continue
  const file = installer.toString('utf8',start+30,start+30+n).replaceAll('\\','/')
  if (/\.gguf$/i.test(file)) model = true
  if (length < 65536 || !/^[\w .@/+()-]+$/.test(file) || file.includes('..') ||
      !existsSync(join(dir,'win-unpacked',file))) continue
  offset = data + length
  // Beta 10 already installed the offline voice, PDF and CPU runtime.
  // Earlier installations fall back to the GGUF-free application upgrade.
  if (file.startsWith('resources/app/') && !file.startsWith('resources/app/node_modules/') &&
      !file.startsWith('resources/app/public/offline/')) continue
  if (file === 'resources/engine/YuriWindow.exe' || file === 'resources/app.asar') continue
  // Beta 14 has neither optional runtime. Include these blocks in the patch.
  if (/^resources\/engine\/(vulkan|speech)\//.test(file)) continue
  const exe = file === 'X1 Chat.exe'
  // PE checksums and version/signature resources vary even for UI-only releases.
  const from = exe ? 65536 : 0
  const to = exe ? length - 4194304 : length
  if (to <= from) continue
  flush(data+from)
  for (let i=from; i<to; i+=4194304) {
    const size = Math.min(4194304,to-i)
    parts.push([file,i,size,core.sha(installer.subarray(data+i,data+i+size))])
    cursor = data + i + size
  }
}
flush(installer.length)
if (model || installer.length > 650 * 1024 ** 2) throw Error('Model-free installer required')
const compressed = gzipSync(Buffer.concat(raw), {level:6})
const patch = { name:'X1-Chat-Patch-' + version + '.gz', bytes:compressed.length, sha256:core.sha(compressed) }
const update = { name, bytes:installer.length, sha256:core.sha(installer) }
const release = { channel:core.channel, version, patch, update, parts }
const test = join(dir,'reconstruction-' + process.pid + '.tmp')
try {
  if (!await core.rebuild(resolve(process.argv[3] || join(dir,'win-unpacked')), release, compressed, test))
    throw Error('Unmatched source file')
} finally { if (existsSync(test)) unlinkSync(test) }
writeFileSync(join(dir, patch.name),compressed)
writeFileSync(join(dir,'recipe.json'), JSON.stringify(release))
console.log('Verified reconstruction',update.bytes,'bytes from',patch.bytes,'download bytes and',parts.length,'ranges')
