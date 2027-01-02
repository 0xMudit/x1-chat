// Run after npm run build and node scripts/prepare-server.mjs.
// Exercise the production HTTP handlers on loopback with a disposable database.
// No model, GPU, user profile, paid credentials or external calls needed.
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const os = require('node:os')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { setTimeout: wait } = require('node:timers/promises')

let host
const engine = http.createServer(async (req, res) => {
  let data = ''
  for await (const chunk of req) data += chunk
  if (!req.url.includes('completions')) return res.end(JSON.stringify({ status: 'ok', data: [] }))
  const text = JSON.parse(data).messages.at(-1)?.content
  if (text === 'DOWN') {
    res.statusCode = 503
    return res.end('no')
  }
  res.setHeader('Content-Type', 'text/event-stream')
  const delta = (s) => 'data: ' + JSON.stringify({ choices: [{ delta: { content: s } }] }) + '\n\n'
  const usage =
    'data: ' + JSON.stringify({ usage: { completion_tokens: 3, prompt_tokens: 12 } }) + '\n\n'
  if (text === 'INVALID') return res.end(delta('first') + 'data: {not-json}\n\n' + delta('last') + usage)
  if (text === 'EMPTY') return res.end('data: [DONE]\n\n')
  if (text === 'ERROR') return res.end('data: {"error":"Unavailable"}\n\n')
  if (text === 'DUPLICATE') return res.end(delta('message') + usage + usage + 'data: [DONE]\n\n')
  if (text === 'PARTIAL') return res.end(delta('unconfirmed partial'))
  if (text === 'SSE') return res.end(delta('完了 😊') + 'data: [DONE]\n\n')
  if (text === 'EOF') return res.end(delta('complete') + usage.trim())
  res.end(delta('Local test reply.') + usage + 'data: [DONE]\n\n')
})
const req = async (url, method = 'GET', payload) => {
  const r = await fetch(host + url, {
    signal: AbortSignal.timeout(12000),
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const data = await r.text()
  let body
  try {
    body = JSON.parse(data)
  } catch {}
  return { code: r.status, body, data, cache: r.headers.get('x-response-cache') }
}
const fails = []
let checks = 0
function check(key, ok, hint = '') {
  checks++
  if (!ok) {
    fails.push(key)
    console.log('FAIL', key, hint)
  }
}
async function main() {
  const status = async (key, c, ...p) => {
    const r = await req(...p)
    check(key, r.code === c, r.code)
    return r.body
  }
  const ch = await status('create', 201, 'chats', 'POST', { title: '京都 😊', pinned: true })
  const path = 'chats/' + ch.id,
    m = path + '/messages'
  const msg = await status('message', 201, m, 'POST', { role: 'user', content: 'one 😊' })
  await status('edit', 200, m + '/' + msg.id, 'PUT', { content: 'changed' })
  await status('star', 200, path, 'PUT', { pinned: false, title: 'two' })
  check('verify edit', (await req(m)).body[0].content === 'changed')
  for (const [p, verb, what] of [
    [path, 'PUT', 'rename'],
    [m, 'POST', 'send'],
    [m, 'PUT', 'patch'],
    [m + '/' + msg.id, 'PUT', 'edit'],
  ]) {
    for (const body of [null, [], true])
      await status(what + ' ' + JSON.stringify(body), 400, p, verb, body)
  }
  await status('no changes', 200, path, 'PUT', {})
  await status('invalid message', 400, m, 'POST', { role: 'systemX', content: 'x' })
  await status('negative stats', 400, m, 'POST', {
    role: 'assistant',
    content: 'ok',
    perf: { tps: -1, evalCount: -3, promptTokens: -3, totalMs: -1 },
  })
  await status('empty image', 400, m, 'POST', {
    role: 'user',
    content: '',
    images: ['data:image/png;base64,'],
  })
  await status('invalid image', 400, m, 'POST', {
    role: 'user',
    content: '',
    images: ['data:image/png;base64,!!!'],
  })
  await status('large title', 400, 'chats', 'POST', { title: 'x'.repeat(201) })
  await status('blank title', 400, 'chats', 'POST', { title: '   ' })
  const second = await status('import', 201, 'chats', 'POST', {
    title: 'A'.repeat(200),
    messages: [
      { role: 'user', content: 'hello' },
      { role: 'assistant', content: 'bye' },
    ],
  })
  await status('edit other chat', 404, 'chats/' + second.id + '/messages/' + msg.id, 'PUT', {
    content: 'wrong',
  })
  check(
    'import order',
    (await req('chats/' + second.id + '/messages')).body.map((m) => m.content).join(',') === 'hello,bye',
  )
  await status('chat deletion', 200, path, 'DELETE')
  await status('deleted chat', 404, path)
  await status('append after delete', 404, m, 'POST', { role: 'user', content: 'gone' })
  await status('invalid UUID', 400, 'chats/bogus')
  await status('preferences bounds', 400, 'preferences', 'PUT', {
    theme: 'dark',
    settings: { system: '', ctx: 10, predict: -1, temp: 0, showPerf: true, autoTitle: true },
  })
  const chat = (text, extra = {}, attrs = {}) =>
    req('chat', 'POST', {
      model: 'local',
      messages: [{ role: 'user', content: text, ...attrs }],
      ...extra,
    })
  for (const [what, opts, attrs] of [
    ['bad role', {}, { role: 'stuff' }],
    ['too many images', {}, { images: Array(5).fill('data:image/png;base64,AAAA') }],
    ['bad scheme', {}, { images: ['not-image'] }],
    ['temperature', { options: { temperature: -1 } }],
    ['zero context', { options: { num_ctx: 0 } }],
    ['bad options', { options: '1' }],
  ]) {
    const r = await chat('testing', opts, attrs)
    check(what, r.code === 400, r.code)
  }
  for (const text of [
    'SSE',
    'EOF',
    'PARTIAL',
    'EMPTY',
    'ERROR',
    'INVALID',
    'DUPLICATE',
    'normal',
    'DOWN',
  ]) {
    const r = await chat(text)
    if (text === 'DOWN') {
      check('downstream error', r.code === 503, r.code)
      continue
    }
    const rows = r.data
      .split('\n')
      .filter(Boolean)
      .map((r) => JSON.parse(r))
    const bad = ['PARTIAL', 'EMPTY', 'ERROR', 'INVALID'].includes(text)
    check(
      text,
      bad ? !!rows.at(-1)?.error : rows.filter((r) => r.done).length === 1 && !rows.some((r) => r.error),
      JSON.stringify(rows).slice(0, 160),
    )
    if (text === 'SSE') check('unicode reply', rows[0]?.message?.content === '完了 😊')
    if (bad || text === 'normal')
      check(text + ' cache', (await chat(text)).cache === (bad ? 'miss' : 'hit'))
  }
  for (const [text, expected] of [
    ['12/8', '1.5'],
    ['9 ÷ -6', '-1.5'],
    ['What is one plus two?', '3'],
    ['9*0', '0'],
    ['6/0', 'undefined'],
    ['2+3!', 'Local test reply.'],
    ['what is 5.5 plus 2.3?', '7.8'],
    ['6/8 as one sentence', '0.75'],
    ['Project label: Violet. What is the project label?', 'Violet'],
    ['The reference code for project Cedar is Amber. What is the reference code?', 'Amber'],
    ['Owner for A is Eve. Owner for B is Adrian. Who is the owner?', 'Which one'],
    ['When is the meeting?', 'Local test reply.'],
  ]) {
    const r = await chat(text)
    check(text, r.data.includes(expected), r.data.slice(0, 70))
  }
  await status('clean chat', 200, 'chats/' + second.id, 'DELETE')
  console.log(checks, 'checks', fails.length, 'failures')
  process.exitCode = Number(!!fails.length)
}

async function run() {
  const cwd = path.resolve(__dirname, '../desktop-server/app')
  if (!fs.existsSync(path.join(cwd, 'server.js'))) throw Error('Stage the desktop server first')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x1-api-'))
  let server
  const socket = require('node:net').createServer()
  try {
    socket.listen(0, '127.0.0.1')
    await once(socket, 'listening')
    const port = socket.address().port
    engine.listen(0, '127.0.0.1')
    await once(engine, 'listening')
    host = 'http://127.0.0.1:' + port + '/api/'
    await new Promise((resolve) => socket.close(resolve))
    server = spawn(process.execPath, ['server.js'], {
      cwd,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'inherit'],
      env: {
        ...process.env,
        HOSTNAME: '127.0.0.1',
        PORT: String(port),
        NODE_ENV: 'production',
        X1_ENGINE_URL: 'http://127.0.0.1:' + engine.address().port,
        X1_DB_PATH: path.join(dir, 'qa.db'),
      },
    })
    let started = false
    server.stdout.on('data', (chunk) => {
      if (String(chunk).includes('Ready in')) started = true
    })
    for (let i = 0; i < 300 && !started && server.exitCode === null; i++) await wait(100)
    if (!started || server.exitCode !== null) throw Error('Isolated server did not start')
    const baseline = await req('chats')
    if (baseline.code !== 200 || !Array.isArray(baseline.body) || baseline.body.length)
      throw Error('Expected an empty test database')
    await main()
  } finally {
    if (server?.pid && server.exitCode === null && server.signalCode === null) {
      const closed = once(server, 'close')
      server.kill()
      await closed
    }
    if (socket.listening) socket.close()
    engine.close()
    for (const file of ['qa.db', 'qa.db-wal', 'qa.db-shm', 'qa.db-journal']) {
      fs.rmSync(path.join(dir, file), { force: true })
    }
    fs.rmdirSync(dir)
  }
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
