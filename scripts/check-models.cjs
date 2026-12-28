// Use a disposable profile on a clean Windows runner. Never touch the user's selected model.
const root=require('node:path')
const os=require('node:os')
const fs=require('node:fs/promises')
const {once}=require('node:events')
const {spawn}=require('node:child_process')
const {catalog,download,starter}=require('../desktop/model-library.cjs')
const {launchEngine}=require('../desktop/engine.cjs')
const {measure}=require('../desktop/acceleration.cjs')
async function main(){
  const base=root.resolve(process.argv[2])
  const resources=root.join(base,'resources')
  const profile=await fs.mkdtemp(root.join(os.tmpdir(),'x1-release-'))
  const child=spawn(root.join(base,'X1 Chat.exe'),['--user-data-dir='+profile],{
    env:{...process.env,X1_DESKTOP_SMOKE:'loader',X1_DB_PATH:root.join(profile,'qa.db')},windowsHide:true,timeout:180000,stdio:['ignore','pipe','pipe']})
  let output=''
  child.stdout.on('data',data=>{output+=data})
  child.stderr.on('data',data=>process.stderr.write(data))
  const [status]=await once(child,'exit')
  if(status!==0||!output.includes('native loader ready')||!output.includes('updater-bridge-ok'))throw Error('Packaged X1 Chat did not start correctly: '+output.slice(-500))
  console.log('Packaged app started with the verified starter model.')
  const second=catalog[1]
  const models=root.join(profile,'models')
  for(let n=0;n<3;n++){
    try{await download(models,second);break}catch(error){if(n===2)throw error}
  }
  await download(models,second,{request:()=>{throw Error('Unexpected redownload')}})
  for(const model of [second,starter]){
    const engine=launchEngine(resources,root.join(resources,'engine'),53971,{id:model.id,
      file:model===starter?undefined:root.join(models,model.files[0].name)})
    try{
      await engine.ready()
      console.log('Verified local inference',await measure(engine))
    }finally{
      if(engine.child.pid&&engine.child.exitCode===null){
        const ended=once(engine.child,'exit')
        engine.child.kill()
        await ended
      }
    }
  }
}
main().catch(error=>{console.error(error);process.exitCode=1})
