// Interactive Windows smoke test using only two newly created test forms.
const {execFileSync,spawn}=require('node:child_process')
const path=require('node:path'), fs=require('node:fs'), os=require('node:os')
const assert=require('node:assert/strict')
const {setTimeout:wait}=require('node:timers/promises')
const {workspace}=require('../desktop/yuri-tasks.cjs')
async function test(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yuri-task-'))
  const exe=path.join(dir,'Form.exe')
  execFileSync(path.join(process.env.SystemRoot,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),
    ['/nologo','/target:winexe','/out:'+exe,path.join(__dirname,'YuriFixture.cs')])
  const forms=['source','destination'].map(name=>spawn(exe,[name,path.join(dir,name)]))
  try {
    const invoke=async request=>{
      if(request.op!=='list')assert.ok(forms.some(f=>f.pid===request.pid))
      const value=JSON.parse(execFileSync(path.resolve('runtime/win-x64/YuriWindow.exe'),[],{
        input:JSON.stringify(request),windowsHide:true,timeout:14000,encoding:'utf8'
      }))
      if(value.error)throw Error(value.error)
      return value
    }
    await wait(1700)
    const {windows}=await invoke({op:'list'})
    const apps=forms.map(f=>windows.find(w=>w.pid===f.pid))
    assert.ok(apps.every(Boolean))
    let allow=false
    const desk=workspace({apps,invoke,progress:({message})=>console.log(message),
      confirm:async detail=>allow && detail.includes('"Apply"')})
    const run=async text=>{
      const result=await desk.run(text)
      assert.ok(!result.error,result.error)
      return result
    }
    const {runPC}=require('../desktop/napolean-pc.cjs')
    const {plan}=require('../desktop/napolean-plan.cjs')
    const step=plan('Napolean type cobalt into Message in Yuri Test Pad source then copy Message from Yuri Test Pad source to Message in Yuri Test Pad destination').steps[0]
    assert.equal(step.delegate,'pc')
    const result=await runPC(step.instruction,{
      invoke:async q=>q.op==='list'?{windows:apps}:invoke(q),progress:()=>{},signal:new AbortController().signal,
      confirm:async detail=>detail.startsWith('App 1 · Yuri Test Pad source\nApp 2 · Yuri Test Pad destination')
    })
    assert.match(result.reply,/Finished 3 steps across 2 app windows/)
    console.log('PASS Napolean matched two isolated windows and completed three steps from a single prompt')
    assert.equal((await run('read Message in app two')).reply,'cobalt')
    assert.match((await desk.run('type blue into Message in app two')).error,/unchanged/)
    assert.match((await desk.run('click Apply in app two')).error,/cancelled/)
    assert.ok(!fs.existsSync(path.join(dir,'destination')))
    allow=true
    await run('click Apply in app two')
    assert.equal(fs.readFileSync(path.join(dir,'destination'),'utf8'),'cobalt')
    assert.match((await desk.run('read Message in app two')).error,/protected/)
    desk.stop()
    console.log('PASS two-app verified write, copy, read, overwrite refusal, cancelled and confirmed clicks, password refusal')
  } finally {
    forms.forEach(child=>child.kill())
  }
}
test().catch(e=>{console.error(e);process.exitCode=1})
