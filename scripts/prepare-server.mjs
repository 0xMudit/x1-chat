// Stages the standalone server for the packaged desktop app.
// electron-builder skips a root-level node_modules folder in extraResources,
// and Next tracing does not copy better-sqlite3's native prebuilds.
// So we copy everything into desktop-server/app and let electron-builder
// copy that folder into resources/app.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'desktop-server')
const appDir = path.join(out, 'app')
const standalone = path.join(root, '.next', 'standalone')

function copyDir(src, dest) {
  if (!existsSync(src)) return
  rmSync(dest, { recursive: true, force: true })
  cpSync(src, dest, { recursive: true })
}

if (!existsSync(path.join(standalone, 'server.js'))) {
  throw new Error('Server build not found. Run "npm run build" first.')
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
copyDir(standalone, appDir)
rmSync(path.join(appDir, 'data'), { recursive: true, force: true })
copyDir(path.join(root, '.next', 'static'), path.join(appDir, '.next', 'static'))
copyDir(path.join(root, 'public'), path.join(appDir, 'public'))
copyDir(
  path.join(root, 'node_modules', 'better-sqlite3'),
  path.join(appDir, 'node_modules', 'better-sqlite3')
)

// Desktop attachments are rendered locally with unoptimized images.
// Don't distribute a second image pipeline or binaries for other operating systems.
if(process.platform==='win32'&&process.arch==='x64'){
  for(const name of ['sharp','@img/sharp-win32-x64']){
    rmSync(path.join(appDir,'node_modules',name),{recursive:true,force:true})
  }
  const prebuilds=path.join(appDir,'node_modules','better-sqlite3','prebuilds')
  if(existsSync(prebuilds))for(const file of readdirSync(prebuilds)){
    if(file.endsWith('.node') && file!=='win32-x64.node')rmSync(path.join(prebuilds,file))
  }
}
await import('./prepare-browser.mjs')
console.log('Prepared desktop server in', path.relative(root, appDir))
// Ship the CPU binding only. The voice runs in a separate local process.
if(process.platform==='win32'){
  for(const name of ['onnxruntime-node','onnxruntime-common']){
    const src=path.join(root,'node_modules',name),to=path.join(appDir,'node_modules',name)
    mkdirSync(to,{recursive:true})
    cpSync(path.join(src,'package.json'),path.join(to,'package.json'))
    const dist=name==='onnxruntime-node'?'dist':'dist/cjs'
    copyDir(path.join(src,dist),path.join(to,dist))
    if(name==='onnxruntime-node'){
      for(const file of ['onnxruntime_binding.node','onnxruntime.dll']){
        const rel='bin/napi-v6/win32/x64/'+file
        cpSync(path.join(src,rel),path.join(to,rel))
      }
    }
  }
}
