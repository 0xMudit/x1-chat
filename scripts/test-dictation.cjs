// Interactive, generated speech only. Never insert in an existing application.
const {execFileSync,spawn}=require('node:child_process')
const path=require('node:path'),fs=require('node:fs'),os=require('node:os')
const assert=require('node:assert/strict')
const {setTimeout:wait}=require('node:timers/promises')
const {controller}=require('../desktop/dictation.cjs')
const {speech}=require('../desktop/yuri.cjs')
async function test(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'x1-dictate-'))
 const wave=path.join(dir,'synthetic.wav'),exe=path.join(dir,'Pad.exe')
 const forms=[]
 let session
 function invoke(q){
   if(q.op==='dictationInsert')assert.ok(forms.some(f=>f.pid===q.pid))
   const val=JSON.parse(execFileSync(path.resolve('runtime/win-x64/YuriWindow.exe'),[],{
     input:JSON.stringify(q),windowsHide:true,timeout:8000,encoding:'utf8'}))
   if(val.error)throw Error(val.error)
   if(q.op==='dictationTarget')assert.equal(val.pid,forms.at(-1).pid,'Test pad must have focus')
   return val
 }
 async function launch(mode){
   const child=spawn(exe,[mode,path.join(dir,mode)])
   forms.push(child)
   await wait(1100)
   assert.equal(child.exitCode,null)
 }
 try{
   await speech({mode:'speak',text:'meeting tomorrow',wave}).done
   const result=await speech({mode:'listen',dictate:true,wave}).done
   assert.ok(result.text,'No synthetic speech result')
   execFileSync(path.join(process.env.SystemRoot,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),
    ['/nologo','/target:winexe','/out:'+exe,path.join(__dirname,'DictationFixture.cs')],{windowsHide:true})
   await launch('original')
   let preview=''
   session=controller({available:()=>true,keys:{register:()=>true,unregister(){}},
     native:async q=>invoke(q),hide:()=>{},paint:async (_,text)=>{preview=text},
     capture:()=>({done:Promise.resolve(result),cancel(){}})})
   const target=invoke({op:'dictationTarget'})
   await session.press()
   assert.equal(preview,result.text.trim())
   assert(!fs.existsSync(path.join(dir,'original')))
   await wait(750)
   await session.press()
   await wait(450)
   assert.equal(fs.readFileSync(path.join(dir,'original'),'utf8'),'note '+preview)
   fs.writeFileSync(path.join(dir,'original.move'),'1')
   await wait(550)
   assert.notEqual(invoke({op:'dictationTarget'}).key,target.key)
   assert.throws(()=>invoke({...target,op:'dictationInsert',text:'wrong target'}))
   assert(!fs.existsSync(path.join(dir,'original.wrong')))
   const q=invoke({op:'dictationTarget'})
   assert.throws(()=>invoke({...q,op:'dictationInsert',text:'newline\n'}))
   fs.writeFileSync(path.join(dir,'original.protect'),'1')
   await wait(550)
   assert.throws(()=>invoke({op:'dictationTarget'}),/protected/)
   console.log('PASS synthetic audio, explicit confirmation, insertion at cursor, changed focus, newline and protected-field refusal')
 }finally{
   session?.stop()
   for(const form of forms)if(form.exitCode===null)form.kill()
   await wait(350)
   fs.rmSync(dir,{recursive:true,force:true,maxRetries:4})
 }
}
test().catch(e=>{console.error(e);process.exitCode=1})
