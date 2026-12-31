// Decode the bundled artwork once at build time. No web runtime or disk reads on first paint.
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const sharp = require('sharp')
async function main() {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Use Windows x64 for the native loader')
  const pixels = await sharp('public/valley.webp').resize(1086,362,{fit:'cover'}).ensureAlpha().raw().toBuffer()
  if (pixels.length !== 1086*362*4) throw Error('Unexpected loader art size')
  for(let i=0; i<pixels.length; i+=4){
    const r=pixels[i]; pixels[i]=pixels[i+2]; pixels[i+2]=r
  }
  const dir = 'native/startup'
  fs.writeFileSync(path.join(dir,'valley.bgrx'), pixels)
  // Precompose the app icon against the loader surface at 3x for high-DPI displays.
  const logo = await sharp('public/icons/icon-192.png').resize(144,144).ensureAlpha().raw().toBuffer()
  if(logo.length!==144*144*4) throw Error('Unexpected loader icon size')
  for(let i=0;i<logo.length;i+=4){
    const a=logo[i+3]/255, r=logo[i]
    logo[i]=Math.round(logo[i+2]*a+24*(1-a))
    logo[i+1]=Math.round(logo[i+1]*a+18*(1-a))
    logo[i+2]=Math.round(r*a+18*(1-a))
    logo[i+3]=255
  }
  fs.writeFileSync(path.join(dir,'logo.bgrx'), logo)
  execFileSync('cargo', ['build','--release','--locked','--target-dir','target'], {cwd:dir,stdio:'inherit'})
  fs.mkdirSync('runtime/win-x64',{recursive:true})
  fs.copyFileSync(path.join(dir,'target/release/x1-fast.exe'),'runtime/win-x64/X1Loader.exe')
}
main().catch(e=>{console.error(e);process.exitCode=1})
