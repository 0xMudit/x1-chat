import { createHash } from 'node:crypto'
import { readFileSync, existsSync, mkdirSync, copyFileSync, readdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import './prepare-yuri.mjs'

const version = 'b13465'
const dir = 'runtime/win-x64'
const digest = '0561a1aa8ec8f4ae3417f272be7ff2b9071460ba9e2baefce8b48203cdd33be5'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const stage = mkdtempSync(join(tmpdir(), 'x1-engine-'))
try {
  const zip = join(stage, 'engine.zip')
  const url = 'https://github.com/ggml-org/llama.cpp/releases/download/' + version + '/llama-' + version + '-bin-win-cpu-x64.zip'
  const archive = process.argv[2] ? readFileSync(process.argv[2]) : Buffer.from(await (await fetch(url)).arrayBuffer())
  if (sha(archive) !== digest) throw Error('Unexpected llama.cpp checksum')
  writeFileSync(zip, archive)
  execFileSync('tar.exe', ['-xf', zip, '-C', stage], { windowsHide: true })
  mkdirSync(dir, { recursive: true })
  for (const file of readdirSync(stage)) {
    if (/^(ggml.*\.dll|llama(-server-impl|-common)?\.dll|llama-server\.exe|mtmd\.dll|libomp\.dll|LICENSE.*)$/i.test(file)) {
      copyFileSync(join(stage, file), join(dir, file))
    }
  }
  if (!existsSync(join(dir, 'llama-server.exe'))) throw Error('Missing runtime')
} finally { rmSync(stage, { recursive: true, force: true }) }

// Keep the Vulkan binaries separate so the CPU fallback never loads a graphics driver.
const vk='https://github.com/ggml-org/llama.cpp/releases/download/'+version+'/llama-'+version+'-bin-win-vulkan-x64.zip'
const bytes = process.argv[3] ? readFileSync(process.argv[3]) : Buffer.from(await (await fetch(vk)).arrayBuffer())
if(sha(bytes)!=='1cdabd064494ce60e818d11f43eef7898f0ac84f5bbfb867a8ef41d34624acd1')throw Error('Unexpected Vulkan runtime')
function installRuntime(name,archive,pattern,required) {
  const temp=mkdtempSync(join(tmpdir(),'x1-'+name+'-'))
  const dest=join(dir,name)
  try {
    const zip=join(temp,'runtime.zip')
    writeFileSync(zip,archive)
    execFileSync('tar.exe',['-xf',zip,'-C',temp],{windowsHide:true})
    mkdirSync(dest,{recursive:true})
    const folder=name==='speech'?join(temp,'Release'):temp
    const selected=readdirSync(folder).filter(file=>pattern.test(file))
    for(const file of required)if(!selected.includes(file))throw Error('Runtime missing '+file)
    for(const file of selected)copyFileSync(join(folder,file),join(dest,file))
    console.log('Prepared',name,selected.length,'files')
  }finally{rmSync(temp,{recursive:true,force:true})}
}
installRuntime('vulkan',bytes,/^(ggml.*\.dll|llama(-server-impl|-common)?\.dll|llama-server\.exe|mtmd\.dll|libomp\.dll|LICENSE.*)$/i,['ggml-vulkan.dll','llama-server.exe','llama-server-impl.dll'])
const speechUrl='https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip'
const speech=process.argv[4]?readFileSync(process.argv[4]):Buffer.from(await (await fetch(speechUrl)).arrayBuffer())
if(sha(speech)!=='ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b')throw Error('Unexpected whisper.cpp runtime')
installRuntime('speech',speech,/^(ggml.*\.dll|whisper-cli\.exe|whisper\.dll)$/i,['whisper-cli.exe','whisper.dll'])
