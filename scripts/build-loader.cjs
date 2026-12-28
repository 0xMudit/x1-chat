// Decode the bundled artwork once at build time. No web runtime or disk reads on first paint.
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { decodeBuffer, resize } = require('next/dist/server/lib/squoosh/impl')
async function main() {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Use Windows x64 for the native loader')
  const image = await decodeBuffer(fs.readFileSync('public/valley.webp'))
  const small = await resize({image, width:1086, height:362})
  const pixels = Buffer.from(small.data)
  if (pixels.length !== 1086*362*4) throw Error('Unexpected loader art size')
  for(let i=0; i<pixels.length; i+=4){
    const r=pixels[i]; pixels[i]=pixels[i+2]; pixels[i+2]=r
  }
  const dir = 'native/startup'
  fs.writeFileSync(path.join(dir,'valley.bgrx'), pixels)
  execFileSync('cargo', ['build','--release','--locked','--target-dir','target'], {cwd:dir,stdio:'inherit'})
  fs.mkdirSync('runtime/win-x64',{recursive:true})
  fs.copyFileSync(path.join(dir,'target/release/x1-fast.exe'),'runtime/win-x64/X1Loader.exe')
}
main().catch(e=>{console.error(e);process.exitCode=1})
