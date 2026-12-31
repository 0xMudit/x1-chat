const {test}=require("node:test")
const assert=require("node:assert/strict")
const {randomUUID}=require("node:crypto")
test("owner sessions fail closed, expire and cannot be altered",async()=>{
  const {isOwner,unlock,overview,lifetime}=await import("../lib/metrics.mjs")
  const secret=randomUUID().replaceAll('-','').slice(0,20)
  const c={url:"https://"+"a".repeat(20)+".supabase.co",key:"public",session:"f".repeat(64),read:"a".repeat(64),write:"b".repeat(64)}
  delete process.env.X1_ANALYTICS
  assert.equal(await overview(null),null)
  await assert.rejects(unlock(secret))
  process.env.X1_ANALYTICS=JSON.stringify(c)
  const now=Date.now()
  const original=global.fetch
  let session
  try {
    global.fetch=async()=>new Response("true")
    session=await unlock(secret,now)
    global.fetch=async()=>new Response("false")
    assert.equal(await unlock(secret,now),null)
  } finally { global.fetch=original }
  assert.ok(isOwner(session,now))
  assert.equal(await unlock("bad"),null)
  assert.equal(isOwner(session,now+lifetime*1000),false)
  assert.equal(await overview("1"+session),null)
  assert.equal(await overview(session.slice(0,-1)+(session.endsWith("e")?"d":"e")),null)
})
test("reports reject sensitive or unbounded data",async()=>{
  const {valid}=await import("../lib/metrics.mjs")
  const p={id:randomUUID(),platform:"Windows",version:"2.0.2-beta.27",startup:543,models:["API"],yuri:true,failed:false,crashed:false,upgraded:true}
  assert.ok(valid(p))
  assert.ok(valid({...p,platform:"Android",version:"0.5.2",startup:null}))
  for (const bad of [{prompt:"no"},{models:["private name"]},{id:"serial"},{startup:123456},{platform:"custom"},{version:"abc"},{yuri:1}])assert.ok(!valid({...p,...bad}))
})
