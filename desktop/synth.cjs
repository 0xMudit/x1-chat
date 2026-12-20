const {fork}=require('node:child_process')
const path=require('node:path')
function renderer(win,register,app){
 let child,idle,busy=false
 function stop(){
   clearTimeout(idle)
   child?.kill()
   child=undefined
 }
 app.once('before-quit',stop)
 win.once('closed',stop)
 register('silence',stop)
 register('synthesize',async data=>{
   if(busy||typeof data.text!=='string'||data.text.length>180||!data.text.trim()||
      ![0,1,.77].includes(data.mix)||!Number.isFinite(data.speed)||data.speed<.7||data.speed>1.4)throw Error('Invalid speech request')
   busy=true
   clearTimeout(idle)
   try{
     const root=app.isPackaged?path.join(process.resourcesPath,'app'):path.join(__dirname,'..')
     child??=fork(path.join(root,'public/yuri/speech.js'),[],{
       env:{...process.env,ELECTRON_RUN_AS_NODE:'1'},serialization:'advanced',windowsHide:true,stdio:['ignore','ignore','ignore','ipc']
     })
     const proc=child
     return await new Promise((resolve,reject)=>{
       const timeout=setTimeout(()=>{failed();stop()},60000)
       const clean=()=>{clearTimeout(timeout);proc.off('exit',failed);proc.off('message',receive);proc.off('error',failed)}
       function failed(){clean();if(proc===child)child=undefined;reject(Error('Speech engine stopped'))}
       function receive(result){clean();if(result.error)reject(Error(result.error));else resolve(result.audio)}
       proc.once('error',failed);proc.once('exit',failed);proc.once('message',receive)
       proc.send(data)
     })
   }finally{busy=false;idle=setTimeout(stop,90000);idle.unref()}
 })
}
module.exports={renderer}
