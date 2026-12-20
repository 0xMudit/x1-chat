import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const root = process.argv[2] || join(process.env.LOCALAPPDATA, 'Programs', 'x1-chat')
const resources = join(root, 'resources')
const app = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const installed = JSON.parse(await readFile(join(resources, 'app', 'package.json'), 'utf8'))
assert.equal(installed.version, app.version, 'Installed desktop server version differs from source')
await access(join(root, 'X1 Chat.exe'))
await access(join(resources, 'engine', 'llama-server.exe'))
for(const file of ['vulkan/ggml-vulkan.dll','vulkan/llama-server.exe','speech/whisper-cli.exe','speech/whisper.dll'])
  await access(join(resources,'engine',file))
const yuri = join(resources, 'engine', 'YuriWindow.exe')
await access(yuri)
const probe = execFileSync(yuri, [], {input:JSON.stringify({op:'list'}),encoding:'utf8',windowsHide:true,timeout:15000})
assert.ok(Array.isArray(JSON.parse(probe).windows), 'Yuri could not enumerate windows')
const {default: library}=await import('../desktop/model-library.cjs')
const models=library.starter.files
assert.equal(models.length,2)
if(process.argv.includes('--first-run')){
  assert.equal(await library.available(join(resources,'model'),library.starter),false)
  for(let attempt=0;attempt<3;attempt++){
    try{await library.download(join(resources,'model'),library.starter);break}
    catch(err){if(attempt===2)throw err;await new Promise(resolve=>setTimeout(resolve,4000))}
  }
}
async function digest(file) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}
for (const {name,sha256:source} of models) {
  const actual = await digest(join(resources, 'model', name))
  assert.equal(actual, source, 'Installed model mismatch: ' + name)
  console.log('Verified', name, actual)
}
console.log('Verified installed X1 Chat', app.version)

const browserDriver = join(resources,'app','automation','driver.cjs')
execFileSync(process.execPath,['-e',"if(typeof require(process.argv[1]).launch!=='function')throw Error('Missing browser driver')",browserDriver],{windowsHide:true,timeout:30000})
await access(join(resources,'app','automation','licenses.txt'))
console.log('Verified browser driver')

// Run from the installed folder so missing native modules fail the release.
const speech = join(resources,'app','public','yuri','speech.js')
const probeVoice = "require(process.argv[1])({data:{text:'Hey, Yuri.',speed:1,mix:.77}}).then(r=>{if(!r.audio||r.audio.length<8000)throw Error(r.error||'No audio');console.log(r.audio.length)})"
const samples = execFileSync(process.execPath,['-e',probeVoice,speech],{encoding:'utf8',windowsHide:true,timeout:90000})
console.log('Verified local speech samples', samples.trim())
await access(join(resources,'engine','YuriPractice.exe'))
await access(join(resources,'app','public','offline','pdf.worker.min.mjs'))
