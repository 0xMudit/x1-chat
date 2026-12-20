// Windows-only, opt-in integration test. No microphone, clipboard or personal apps.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {speech,commands,wakeResult} = require('../desktop/yuri.cjs')
const {workspace} = require('../desktop/yuri-tasks.cjs')

async function test(){
  assert.equal(process.platform,'win32','This test needs Windows English speech')
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'x1-speech-'))
  const wave=path.join(folder,'voice.wav')
  const stop=path.join(folder,'stop.wav')
  const generate=(text,file)=>speech({mode:'speak',text,wave:file}).done
  const apps=[1,2].map(i=>({handle:i,pid:i,title:'Fixture '+i}))
  const field={id:1,key:'msg',name:'Message',editable:true,readable:true,kind:'Edit'}
  const actions=[]
  let block=false,started
  const inspectStarted=new Promise(resolve=>{started=resolve})
  const session=workspace({
    apps,progress:()=>{},
    invoke:async(q,signal)=>{
      if(block){
        started()
        return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))
      }
      if(q.op==='inspect')return {controls:[field]}
      actions.push([q.op,q.handle])
      if(q.op==='read')return {text:'sample'}
      assert.equal(q.text,'sample')
      return {ok:true}
    },
  })
  try{
    await session.prepare()
    await generate('continue browser then summarize then save notes',wave)
    const web=await speech({mode:'listen',commands,wave}).done
    const planner=require('../desktop/web-plan.cjs')
    assert.deepEqual(planner.steps(planner.request(web.text)).map(x=>x.op),['summarize','save notes'])
    console.log('PASS recognized spoken browser continuation and two-step plan')
    await generate('copy Message from app one to Message in app two',wave)
    const recognize=()=>speech({mode:'listen',commands:commands.concat(session.commands()),wave}).done
    const result=await recognize()
    assert.equal(result.grammar,'commands')
    assert.ok(result.confidence>=0.55)
    assert.equal((await session.run(result.text)).error,undefined)
    assert.deepEqual(actions,[['read',1],['write',2]])
    console.log('PASS recognized app numbers and verified synthetic transfer')

    const original=fs.readFileSync(wave)
    const data=original.indexOf('data')
    assert.ok(data>0)
    const pos=data+8, length=original.readUInt32LE(data+4)
    assert.ok(length>0 && pos+length<=original.length)
    for(const amplitude of [0,4]){
      const testWave=Buffer.from(original)
      for(let i=0;i<length;i+=2)testWave.writeInt16LE(amplitude*((i*31%7)-3),pos+i)
      fs.writeFileSync(wave,testWave)
      const heard=await speech({mode:'wake',commands:['hey yuri','stop listening','stop yuri'],wave}).done
      assert.ok(!wakeResult(heard).awake)
    }
    assert.ok(!wakeResult({text:'hey yuri',grammar:'commands',confidence:.4}).awake)
    console.log('PASS silence, low noise and uncertain wake phrase')

    await generate('Stop listening',stop)
    block=true
    const pending=session.run(result.text)
    await inspectStarted
    const heard=await speech({mode:'guard',commands:['stop Yuri','stop listening','cancel task','stop task','stop'],wave:stop}).done
    assert.equal(heard.text.toLowerCase(),'stop listening')
    session.stop()
    await assert.rejects(pending,/abort/i)
    assert.equal(actions.length,2)
    console.log('PASS spoken stop during pending inspection, no additional actions')
  }finally{
    session.stop()
    for(const file of [wave,stop])if(fs.existsSync(file))fs.unlinkSync(file)
    fs.rmdirSync(folder)
  }
}
test().catch(error=>{console.error(error);process.exitCode=1})
