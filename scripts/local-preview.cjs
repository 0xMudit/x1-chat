// Build an unpacked local test app. The public installer, caches and profile stay separate.
const fs=require('node:fs')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
const {build,version}=require('../package.json')
const {validFile}=require('../desktop/release.cjs')
const {starter}=require('../desktop/model-library.cjs')
async function main(){
 if(process.platform!=='win32')throw Error('Windows x64 required.')
 const installed=path.join(process.env.LOCALAPPDATA,'Programs/x1-chat/resources')
 const base=path.join(installed,'model')
 const engine=path.join(installed,'engine')
 for(const file of starter.files)if(!await validFile(path.join(base,file.name),file))throw Error('Check your installed starter model first.')
 if(!fs.existsSync('desktop-server/app/server.js'))throw Error('Build and prepare the desktop server first.')
 const out=path.resolve('dist-electron','preview-'+Date.now())
 fs.mkdirSync(out,{recursive:true})
 const name='X1 Chat Napolean Preview'
 build.appId='com.x1chat.napolean.preview'
 build.productName=name
 build.extraMetadata={name:'x1-chat-napolean-preview',productName:name,version:version.split('-')[0]+'-preview.3'}
 build.directories.output=out
 build.extraResources=build.extraResources.filter(r=>r.to!=='engine')
 build.extraResources.push({from:base,to:'model',filter:starter.files.map(f=>f.name)},
   {from:engine,to:'engine',filter:['**/*','!YuriWindow.exe','!YuriPractice.exe']},
   {from:'runtime/win-x64',to:'engine',filter:['YuriWindow.exe','YuriPractice.exe']})
 const config=path.join(out,'preview.json')
 fs.writeFileSync(config,JSON.stringify(build))
 execFileSync(process.execPath,['node_modules/electron-builder/cli.js','--win','dir','--x64','--config',config,'--publish','never'],{stdio:'inherit',windowsHide:true})
 const dest=path.join(out,'win-unpacked')
 for(const file of starter.files)if(!await validFile(path.join(dest,'resources','model',file.name),file))throw Error('Missing local model copy.')
 console.log(path.join(dest,name+'.exe'))
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
