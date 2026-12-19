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
const files = {
  'Qwen3.5-0.8B-Heretic-Uncensored.Q4_K_M.gguf': 'b1eef814337586e85f496eb53e86ddc2b151ee6a83249e95a66efb9585c70f42',
  'Qwen3.5-0.8B-Heretic-Uncensored.mmproj-Q8_0.gguf': 'ba56bf5580a809a43df5b1c01d641ed393fd3060754deb4083cac13d825cee20',
}
for (const [file, hash] of Object.entries(files)) {
  if (sha(readFileSync(join('model', file))) !== hash) throw Error('Incorrect GGUF file: ' + file)
}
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
