// Interactive Windows check. Only the two disposable practice windows are targeted.
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {release} from 'node:os'
import path from 'node:path'
const dir=path.resolve('runtime/win-x64')
function invoke(request){
 const raw=execFileSync(path.join(dir,'YuriWindow.exe'),[],{
  windowsHide:true,timeout:15000,encoding:'utf8',input:JSON.stringify({task:true,...request})})
 return JSON.parse(raw.replace(/^\uFEFF/,''))
}
const practice=spawn(path.join(dir,'YuriPractice.exe'),[],{stdio:'ignore'})
try{
 await new Promise((resolve,reject)=>{practice.once('spawn',resolve);practice.once('error',reject)})
 let apps=[]
 for(let i=0;i<10&&apps.length<2;i++){
  await sleep(500)
  apps=invoke({op:'list'}).windows.filter(w=>w.pid===practice.pid)
 }
 const a=apps.find(w=>w.title==='Yuri Practice A'),b=apps.find(w=>w.title==='Yuri Practice B')
 assert(a&&b,'Expected both practice windows')
 const field=app=>invoke({...app,op:'inspect'}).controls.find(c=>c.editable).key
 const source=field(a),target=field(b)
 assert.equal(invoke({...a,op:'read',key:source}).text,'Sunrise hike')
 assert.equal(invoke({...b,op:'read',key:target}).text,'')
 assert.match(invoke({...b,title:'Stale window',op:'write',key:target,text:'blocked'}).error,/changed/)
 assert.equal(invoke({...b,op:'read',key:target}).text,'')
 const focus=invoke({...a,op:'focus'})
 assert(focus.ok||focus.error?.includes('in front'))
 const result=invoke({...b,op:'write',key:target,text:'Practice only'})
 if(result.error)assert.match(result.error,/in front/)
 assert.equal(invoke({...b,op:'read',key:target}).text,result.ok?'Practice only':'')
 assert.equal(invoke({...a,op:'read',key:source}).text,'Sunrise hike')
 console.log('Windows',release(),'stale target rejected, source unchanged, target',result.ok?'verified':'safely blocked')
}finally{
 if(practice.pid&&practice.exitCode===null)practice.kill()
}
