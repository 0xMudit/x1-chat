const {test}=require("node:test")
const assert=require("node:assert/strict")
const {createHash,randomUUID}=require("node:crypto")
test("owner sessions fail closed, expire and cannot be altered",async()=>{
  const {isOwner,unlock,overview,lifetime}=await import("../lib/metrics.mjs")
  const secret=randomUUID()
  const c={url:"https://"+"a".repeat(20)+".supabase.co",key:"public",owner:createHash("sha256").update(secret).digest("hex"),session:"f".repeat(64),read:"a".repeat(64),write:"b".repeat(64)}
  delete process.env.X1_ANALYTICS
  assert.equal(await overview(null),null)
  assert.throws(()=>unlock(secret))
  process.env.X1_ANALYTICS=JSON.stringify(c)
  const now=Date.now()
  const session=unlock(secret,now)
  assert.ok(isOwner(session,now))
  assert.equal(unlock("bad"),null)
  assert.equal(isOwner(session,now+lifetime*1000),false)
  assert.equal(await overview("1"+session),null)
  assert.equal(await overview(session.slice(0,-5)+"eeeee".replace(/e/g,session.endsWith("eeeee")?"d":"e")),null)
})
test("reports reject sensitive or unbounded data",async()=>{
  const {valid}=await import("../lib/metrics.mjs")
  const p={id:randomUUID(),platform:"Windows",version:"2.0.2-beta.27",startup:543,models:["API"],yuri:true,failed:false,crashed:false,upgraded:true}
  assert.ok(valid(p))
  assert.ok(valid({...p,platform:"Android",version:"0.5.2",startup:null}))
  for (const bad of [{prompt:"no"},{models:["private name"]},{id:"serial"},{startup:123456},{platform:"custom"},{version:"abc"},{yuri:1}])assert.ok(!valid({...p,...bad}))
})
