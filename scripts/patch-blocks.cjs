// Stored ZIP entries in the Windows NSIS update. Inspect bytes only, never
// extract paths from the previous release or execute the previous installer.
const {gzipSync} = require('node:zlib')
const core = require('../desktop/release.cjs')
const zip = Buffer.from([80,75,3,4])
const MiB = 1024 * 1024

function* entries(bytes) {
  let next = 0
  while (next < bytes.length) {
    const start = bytes.indexOf(zip, next)
    if (start < 0 || start+30 > bytes.length) return
    next = start + 4
    if (bytes.readUInt16LE(start+8) !== 0) continue
    const size = bytes.readUInt32LE(start+18)
    const n = bytes.readUInt16LE(start+26)
    const data = start + 30 + n + bytes.readUInt16LE(start+28)
    if (!n || n > 512 || size !== bytes.readUInt32LE(start+22) || data+size > bytes.length) continue
    const file = bytes.toString('utf8',start+30,start+30+n).replaceAll('\\','/')
    if (/\.gguf$/i.test(file) || /^resources\/model\//i.test(file)) throw Error('Model-free installer required')
    if (!/^[\w .@/+()-]+$/.test(file) || file.split('/').some(p=>!p || p==='.' || p==='..')) continue
    next = data + size
    if (size >= 16384) yield {file, data, size}
  }
}

function buildPatch(installer, base, onDisk) {
  const previous = new Map()
  for (const {file,data,size} of entries(base)) previous.set(file, base.subarray(data,data+size))
  const parts = [], raw = []
  let cursor = 0
  function flush(end) {
    if (end > cursor) {
      raw.push(installer.subarray(cursor,end))
      parts.push([null,0,end-cursor])
      cursor = end
    }
  }
  for (const {file,data,size} of entries(installer)) {
    const source = previous.get(file)
    if (!source || !onDisk(file)) continue
    // Keep release-specific code and variable names in the payload. This also
    // avoids depending on a particular Next build ID for older installations.
    if (file.startsWith('resources/app/.next/') || file==='resources/app.asar' ||
        file==='resources/engine/YuriWindow.exe' || file==='resources/engine/YuriPractice.exe') continue
    const exe = file==='X1 Chat.exe'
    const start = exe ? 65536 : 0
    const end = exe ? size - 4*MiB : size
    for (let offset=start; offset<end; offset+=4*MiB) {
      const length = Math.min(4*MiB,end-offset)
      const chunk = installer.subarray(data+offset,data+offset+length)
      // Only equal blocks from the same installed file and offset qualify.
      if (!source.subarray(offset,offset+length).equals(chunk)) continue
      flush(data+offset)
      parts.push([file,offset,length,core.sha(chunk)])
      cursor = data+offset+length
    }
  }
  flush(installer.length)
  const literals = Buffer.concat(raw)
  if (literals.length>128*MiB) throw Error('Patch exceeds the installed updater limit')
  return {parts,compressed:gzipSync(literals,{level:9})}
}
module.exports={buildPatch}
