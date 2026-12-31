// Run after prepare:engine, next build and prepare-server. No signing key is needed to package.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { execFileSync } from 'node:child_process'
const { version, build } = JSON.parse(readFileSync('package.json'))
if (!/^\d+\.\d+\.\d+(?:-beta\.\d+)?$/.test(version)) throw Error('Invalid Windows release version')
if (!version.includes('-beta.') && !(process.env.WIN_CSC_LINK && process.env.WIN_CSC_KEY_PASSWORD))
  throw Error('Stable builds require the Windows publisher certificate')
const mode = process.argv[2]
const stage = process.argv[3]
if (!['update', 'setup'].includes(mode) || (stage && !['unpacked','repack'].includes(stage))) throw Error('Invalid packaging options')
if (stage && (!version.includes('-beta.') || process.env.WIN_CSC_LINK || process.env.CSC_LINK))
  throw Error('SignPath packaging requires a beta without a separate certificate')
if (!existsSync('desktop-server/app/server.js') || JSON.parse(readFileSync('desktop-server/app/package.json')).version !== version)
  throw Error('Rebuild the desktop server before packaging')
const out = resolve('dist-electron', version, mode)
mkdirSync(out, { recursive: true })
build.directories.output = out
if (mode === 'update') {
  build.compression = 'store'
  build.extraResources = build.extraResources.filter(r => r.to !== 'model')
  build.nsis.include = 'build/keep-model.nsh'
  build.win.artifactName = 'X1-Chat-Update-${version}.exe'
} else {
  process.env.ELECTRON_BUILDER_COMPRESSION_LEVEL = '3'
}
if (process.env.CSC_LINK || process.env.WIN_CSC_LINK) build.forceCodeSigning = true
const source = resolve('dist-electron',version,'update','win-unpacked')
if (stage === 'unpacked' && mode !== 'update') throw Error('Prepare the app only once')
if (stage === 'repack' && (!existsSync(join(source,'X1 Chat.exe')) || existsSync(join(source,'resources','model'))))
  throw Error('A prepared, model-free Windows app is required')
const config = join(out,'config.json')
writeFileSync(config, JSON.stringify(build))
execFileSync(process.execPath, ['node_modules/electron-builder/cli.js','--win',...(stage==='unpacked'?['--dir']:['nsis']),...(stage==='repack'?['--prepackaged',source]:[]),'--x64','--config',config,'--publish','never'], {stdio:'inherit'})
