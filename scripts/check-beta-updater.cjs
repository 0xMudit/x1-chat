// Run the production updater against a signed release, with Electron lifecycle
// and child launches recorded instead of closing a developer's running app.
const path = require('node:path')
const fs = require('node:fs')
const vm = require('node:vm')
const { createRequire } = require('node:module')
const { EventEmitter } = require('node:events')
const assert = require('node:assert/strict')
const { setTimeout: delay } = require('node:timers/promises')
const { version } = require('../package.json')
const core = require('../desktop/release.cjs')
const root = path.resolve(process.argv[2])
const live = process.argv.includes('--live')
const pub = path.resolve('dist-electron',version,'publish')
const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'x1-beta-test-'))
const file = require.resolve('../desktop/updater.cjs')
const load = createRequire(file)
const tag = 'v' + version
const app = Object.assign(new EventEmitter(),{
  isPackaged:true, getVersion:() => '2.0.2-beta.5', getPath:() => directory,
  quit:() => app.emit('will-quit'),
})
const handlers = {}, launches = [], urls = []
const webContents = { mainFrame:{},send:()=>{},isLoading:()=>false }
let first, signedRelease
const context = {
  process:{ platform:'win32',env:{},execPath:path.join(root,'X1 Chat.exe') },
  __dirname:path.dirname(file), module:{},console, Buffer, AbortController, clearTimeout,
  setInterval: () => ({unref(){}}),
  setTimeout(fn,ms) {
    if (ms === 4000) { first = fn; return {unref(){}} }
    return setTimeout(fn,ms)
  },
  require(id) {
    if (id === 'electron') return {app,ipcMain:{handle:(name,cb)=>{handlers[name]=cb}}}
    if (id === 'node:child_process') return {spawn:(target,args)=>{
      launches.push([target,...args])
      return Object.assign(new EventEmitter(),{unref(){}})
    }}
    return load(id)
  },
  async fetch(url, opts) {
    urls.push(url)
    if (url.includes('.exe')) throw Error('Unexpected model-free fallback or full installer download')
    if (live) {
      const result=await fetch(url,opts)
      if (url.endsWith(core.manifestName)) {
        signedRelease=core.authenticate(await result.clone().json(),version,fs.readFileSync(path.join(context.__dirname,'update-public.pem')))
      }
      return result
    }
    const bytes = url.includes('/releases?') ?
      JSON.stringify([{tag_name:tag,prerelease:true,assets:[{name:core.manifestName,state:'uploaded'}]}]) :
      fs.readFileSync(path.join(pub,path.basename(url)))
    return {ok:true,url,body:[Buffer.from(bytes)]}
  },
}
async function run() {
  vm.runInNewContext(fs.readFileSync(file,'utf8'),context)
  context.module.exports.initUpdater({webContents,isDestroyed:()=>false})
  await first()
  const state = handlers['updater:get-state']()
  assert.equal(state.status,'downloaded',JSON.stringify(state))
  assert.equal(state.version,version)
  assert.equal(launches.length,0)
  assert.equal(urls.length,3)
  const exe = path.join(directory,'updates','X1-Chat-Update-' + version + '.exe')
  assert.equal(await core.fileHash(exe),live ? signedRelease.update.sha256 : await core.fileHash(path.join(pub,path.basename(exe))))
  if (process.argv.includes('--exit')) app.quit()
  else {
    await handlers['updater:update']({sender:webContents,senderFrame:webContents.mainFrame})
    await delay(1500)
  }
  assert.deepEqual(launches,[[exe,'/S',...(process.argv.includes('--exit') ? [] : ['--force-run'])]])
  console.log('PASS',urls,'staged exact signed update and requested',launches[0].slice(1))
}
run().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>{
  fs.rmSync(directory,{recursive:true,force:true})
})
