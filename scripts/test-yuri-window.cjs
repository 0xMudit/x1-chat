// Interactive opt-in smoke test. Only the disposable test form can be targeted.
const {execFileSync,spawn}=require('node:child_process')
const path=require('node:path'), fs=require('node:fs'), os=require('node:os')
const assert=require('node:assert/strict')
const {setTimeout:wait}=require('node:timers/promises')
const {session,instructions}=require('../desktop/yuri-actions.cjs')
async function test(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yuri-'))
  const app=path.join(dir,'Fixture.exe'), output=path.join(dir,'result.txt')
  const name=path.basename(dir), title='Yuri Test Pad '+name
  execFileSync(path.join(process.env.SystemRoot,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),
    ['/nologo','/target:winexe','/out:'+app,path.join(__dirname,'YuriFixture.cs')])
  const fixture=spawn(app,[name,output])
  try {
    const invoke=async request=>{
      if(request.op!=='list') {
        assert.equal(request.pid,fixture.pid)
        assert.equal(request.title,title)
      }
      const result=JSON.parse(execFileSync(path.resolve('runtime/win-x64/YuriWindow.exe'),[],{
        input:JSON.stringify(request),windowsHide:true,timeout:14000,encoding:'utf8',maxBuffer:5000000
      }))
      if(result.error)throw Error(result.error)
      return result
    }
    await wait(1500)
    const desktop=session(invoke)
    const target=(await desktop.list()).find(w=>w.title===title)
    assert.ok(target)
    const scan=await desktop.scan(target.token)
    assert.ok(scan.image?.startsWith('/9j/'))
    console.log('Window captured',scan.controls)
    const steps=instructions('move to Message then click Message then type "Hello Yuri 42" then click Apply',scan.controls)
    await desktop.execute(scan.id,steps,async()=>true,i=>console.log(steps[i].op))
    assert.equal(fs.readFileSync(output,'utf8'),'Hello Yuri 42')
    await assert.rejects(desktop.scan(),/protected field/)
    console.log('PASS image, pointer, typing, click, protected field')
  } finally {
    fixture.kill()
  }
}
test().catch(e=>{console.error(e);process.exitCode=1})
