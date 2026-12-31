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
const baseline = require('./patch-base.json').version
const core = require('../desktop/release.cjs')
const root = path.resolve(process.argv[2])
const live = process.argv.includes('--live')
const pub = path.resolve('dist-electron',version,'publish')
const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'x1-beta-test-'))
const file = require.resolve('../desktop/updater.cjs')
const load = createRequire(file)
const tag = 'v' + version
const app = Object.assign(new EventEmitter(),{
  isPackaged:true, getVersion:() => baseline, getPath:() => directory,
  quit:() => app.emit('will-quit'),
})
const handlers = {}, launches = [], urls = []
const webContents = { mainFrame:{},send:()=>{},isLoading:()=>false }
let first, signedRelease, patchRedirect
const ranges = []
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
    // Signed redirect URLs contain temporary credentials. Never print them.
    const base = core.rootURL(version)
    const feed = 'https://api.github.com/repos/' + core.repo + '/releases?per_page=50'
    const patch = signedRelease && base + signedRelease.patch.name
    const expected = [feed, base + core.manifestName, patch][urls.length] || patchRedirect
    if (!expected || url !== expected) throw Error('Unexpected update request')
    urls.push(url === patchRedirect ? 'patch range' : url)
    if (live) {
      const result=await fetch(url,opts)
      if (url === base + core.manifestName) {
        signedRelease=authenticate(await result.clone().json())
      } else if (url === patch || url === patchRedirect) {
        if (url === patch) patchRedirect=result.url
        if (result.status === 206) ranges.push(result.headers.get('content-range'))
      }
      return result
    }
    const bytes = url.includes('/releases?') ?
      JSON.stringify([{tag_name:tag,prerelease:version.includes('-beta.'),assets:[{name:core.manifestName,state:'uploaded'}]}]) :
      fs.readFileSync(path.join(pub,path.basename(url)))
    if (url === base + core.manifestName) signedRelease=authenticate(JSON.parse(bytes))
    return {ok:true,url,body:[Buffer.from(bytes)]}
  },
}
function authenticate(envelope) {
  return core.authenticate(envelope,version,fs.readFileSync(path.join(context.__dirname,'update-public.pem')))
}
async function run() {
  vm.runInNewContext(fs.readFileSync(file,'utf8'),context)
  context.module.exports.initUpdater({webContents,isDestroyed:()=>false})
  await first()
  const state = handlers['updater:get-state']()
  assert.equal(state.status,'downloaded',JSON.stringify(state))
  assert.equal(state.version,version)
  assert.equal(launches.length,0)
  if (ranges.length) {
    const bytes=signedRelease.patch.bytes
    const stride=Math.ceil(bytes/3)
    assert.equal(urls.length,5)
    assert.deepEqual(ranges.sort(),[0,1,2].map(i=>
      'bytes '+i*stride+'-'+(Math.min(bytes,(i+1)*stride)-1)+'/'+bytes
    ).sort())
  } else assert.equal(urls.length,3)
  const exe = path.join(directory,'updates','X1-Chat-Update-' + version + '.exe')
  assert.equal(await core.fileHash(exe),signedRelease.update.sha256)
  if (!live) assert.equal(await core.fileHash(exe),await core.fileHash(path.join(pub,path.basename(exe))))
  if (process.argv.includes('--exit')) app.quit()
  else {
    await handlers['updater:update']({sender:webContents,senderFrame:webContents.mainFrame})
    await delay(1500)
  }
  assert.deepEqual(launches,[[exe,'/S',...(process.argv.includes('--exit') ? [] : ['--force-run'])]])
  console.log('PASS',baseline,'to',version,urls,ranges,'staged exact signed update and requested',launches[0].slice(1))
}
run().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>{
  fs.rmSync(directory,{recursive:true,force:true})
})
