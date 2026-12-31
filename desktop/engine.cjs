const path = require('node:path')
const fs = require('node:fs')
const { spawn } = require('node:child_process')
const { randomBytes } = require('node:crypto')
const { setTimeout: delay } = require('node:timers/promises')

function launchEngine(root, runtime, port, config={}) {
  const prefix = path.join(root, 'model', 'Qwen3.5-0.8B-Heretic-Uncensored.')
  if (!config.file) for (const suffix of ['Q4_K_M.gguf', 'mmproj-Q8_0.gguf']) {
    if (!fs.existsSync(prefix + suffix)) {
      throw new Error('The built-in model is missing. Reopen X1 Chat while online to restore the missing files. Your chats are stored separately.')
    }
  }
  const url = 'http://127.0.0.1:' + port
  const key = config.key || randomBytes(32).toString('hex')
  const device=/^Vulkan\d+$/.test(config.device)?config.device:null
  if(device)runtime=path.join(runtime,'vulkan')
  const child = spawn(path.join(runtime, 'llama-server.exe'), [
    ...(device?['--device',device,'--n-gpu-layers','auto','--no-mmproj-offload']:[]),
    ...require('./care.cjs').flags(config),
    '--model', config.file || prefix + 'Q4_K_M.gguf',
    ...(config.file ? [] : ['--mmproj', prefix + 'mmproj-Q8_0.gguf']),
    '--alias', config.id || 'Qwen3.5-0.8B', '--host', '127.0.0.1', '--port', String(port),
    '--ctx-size', '8192', '--parallel', '1', '--reasoning', 'off',
    '--no-webui', '--offline', '--no-warmup', '--api-key', key,
  ], { cwd: runtime, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
  let failure = null, log = ''
  child.stderr.on('data', data => { log = (log + data).slice(-1600) })
  child.once('error', e => { failure = e })
  child.once('exit', code => { failure = new Error('Local model stopped (' + code + '). ' + log.replaceAll(key, '[key]')) })
  async function ready() {
    const started=Date.now()
    const deadline = started + 120000
    while (Date.now() < deadline) {
      if (failure) throw failure
      try {
        const res = await fetch(url + '/health', {
          headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(2000),
        })
        if (res.ok && (await res.json()).status === 'ok') return
      } catch { /* still loading */ }
      await delay(Math.min(200, 40+(Date.now()-started)/15))
    }
    throw new Error('The built-in model took too long to load. Close other apps and restart X1 Chat.')
  }
  return { url, key, child, ready, backend:device||'CPU', id:config.id||'Qwen3.5-0.8B' }
}
// A constant token wakes llama.cpp without generating text or forwarding a draft.
function wakeOnInput(engine, request=fetch, now=Date.now) {
  let last = -Infinity, pending = false
  return async function wake() {
    if (!engine.idle || !engine.child || pending || now() - last < 30000) return
    pending = true
    last = now()
    const child = engine.child
    const headers = { Authorization: 'Bearer ' + engine.key, 'Content-Type': 'application/json' }
    try {
      const status = await request(engine.url + '/props', { headers, signal: AbortSignal.timeout(2000) })
      if (!status.ok || !(await status.json()).is_sleeping || child !== engine.child || child.exitCode != null) return
      const res = await request(engine.url + '/tokenize', {
        method: 'POST', headers, signal: AbortSignal.timeout(30000),
        body: JSON.stringify({ content: 'x' })
      })
      await res.body?.cancel()
    } catch { /* The normal send path can wake the worker too. */ }
    finally { pending = false }
  }
}
// Keep intentional switches and late exits from reviving an old process.
// Never resubmit an interrupted chat or Yuri command.
function recoveryBudget(now=Date.now){
  let attempts=[]
  return ()=>{
    const time=now()
    attempts=attempts.filter(t=>time-t<60000)
    if(attempts.length>=2)return false
    attempts.push(time)
    return true
  }
}
module.exports = { launchEngine, wakeOnInput, recoveryBudget }
