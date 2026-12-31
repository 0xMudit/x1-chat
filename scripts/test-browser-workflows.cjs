const path=require('node:path'),assert=require('node:assert/strict'),fs=require('node:fs')
// Uses only disposable profiles and intercepted .invalid pages. No personal browser tabs.
const files=Object.fromEntries(require('../desktop/browsers.cjs').installed().map(x=>[x.name,x.file]))
if(require.main===module&&!Object.keys(files).length)throw Error('Install Firefox, Brave or Chrome to run this test.')
const driver=()=>require(path.join(process.env.X1_TEST_RESOURCES||path.resolve('desktop-server'),'app/automation/driver.cjs'))
const {automation,launch}=require(path.resolve('desktop/web-task.cjs'))
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'x1-browser-test-'))
const fixture='<html><body><main><h1>Study</h1><label>Topic <input id="title"></label><label>Level<select id="level"><option>Basic</option><option>Advanced</option></select></label><label><input type="checkbox" id="examples">Include examples</label><button onclick="document.querySelector(\'h1\').textContent=\'Finished: \'+document.querySelector(\'input\').value">Generate</button><a href="/more">Read more</a><input type="search" placeholder="Search"><button id="swap">Next</button><div style="height:2000px">A lesson on cities.</div></main></body></html>'
async function test(name,file=files[name]){
 let page,mode=''
 const a=automation({driver,available:()=>[{name,file}],dir,
 open:async(d,app)=>{
  const browser=await launch(d,app,true)
  page=(await browser.pages())[0]
  await page.setRequestInterception(true)
  page.on('request',r=>r.respond({status:200,contentType:'text/html',body:r.url().endsWith('more')?'<main>Read the article about urbanization.</main>':fixture}).catch(()=>{}))
  return browser
 },
 choose:async opts=>opts[0],approve:async(label,detail)=>{
 if(mode==='changed')await page.evaluate(()=>document.querySelector('#swap').outerHTML='<button id="swap">Next</button>')
 return mode!=='cancel'
 },progress:s=>!s.finished&&console.log(s.message),infer:async()=> 'Summary of cities.'})
 try{
 let r=await a.run('Browser task in '+name+': open x1-test.invalid then fill Topic with Urbanization then select Advanced from Level then check Include examples then click Generate then wait for Finished then list links then read page then save notes')
 console.log(name,r.reply)
 assert.equal(r.log.length,9)
 const second=await page.browser().newPage()
 await second.setRequestInterception(true)
 second.on('request',req=>req.respond({status:200,contentType:'text/html',body:'<main>USD 19<table><tr><th>Topic</th><th>Cost</th></tr><tr><td>Urbanization</td><td>=1+1</td></tr></table></main>'}).catch(()=>{}))
 await second.goto('https://x1-test.invalid/more',{waitUntil:'domcontentloaded'})
 const review=await a.run('Continue browser: next tab then compare prices then extract table then previous tab')
 assert.equal(review.log.length,4,review.reply)
 assert.match(review.content,/USD 19/)
 assert.match(review.content,/"'=1\+1"/)
 await second.close()
 assert.equal(await page.$eval('#level',e=>e.value),'Advanced')
 assert.equal(await page.$eval('#examples',e=>e.checked),true)
 assert(r.content.includes('Finished: Urbanization'))
 r=await a.run('Continue browser: scroll down then scroll up then click Read more then find urbanization then summarize then save notes')
 console.log(r.reply)
 assert.equal(r.log.length,6)
 r=await a.run('Continue browser: go back then list controls')
 assert.equal(r.log.length,2,r.reply)
 assert.equal(await page.evaluate(()=>location.pathname),'/')
 r=await a.run('Continue browser: go forward then go back then find A lesson on cities')
 assert.equal(r.log.length,3,r.reply)
 r=await a.run('Continue browser: fill Search with cities then press Enter')
 assert.equal(r.log.length,2,r.reply)
 assert.equal(await page.$eval('input[type=search]',e=>e.value),'cities')
 mode='cancel'
 r=await a.run('Continue browser: click Next');assert.equal(r.log.length,0);assert.match(r.reply,/cancelled/)
 mode='changed'
 r=await a.run('Continue browser: click Next');assert.equal(r.log.length,0);assert.match(r.reply,/changed/)
 mode=''
 await page.setContent('<input type="password"><button>Enter</button>')
 r=await a.run('Continue browser: click Enter');assert.equal(r.log.length,0);assert.match(r.reply,/protected/)
 console.log('PASS',name)
 }finally{await a.stop()}
}
async function run(browsers){
 try{
   for(const [name,file] of Object.entries(browsers))await test(name,file)
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
module.exports={run}
if(require.main===module)run(files).catch(e=>{console.error(e);process.exitCode=1})
