const {test}=require("node:test")
const assert=require("node:assert/strict")
const {randomUUID}=require("node:crypto")
test('both factors are required, bound to one challenge and expire',async()=>{
  const {isOwner,begin,unlock,overview,lifetime}=await import('../lib/metrics.mjs')
  const c={url:'https://'+'a'.repeat(20)+'.supabase.co',key:'public',session:'f'.repeat(64),read:'a'.repeat(64),write:'b'.repeat(64)}
  delete process.env.X1_ANALYTICS
  assert.equal(await overview(null),null)
  await assert.rejects(begin('owner@example.com','example password'))
  process.env.X1_ANALYTICS=JSON.stringify(c)
  const original=global.fetch, email='owner@example.com',now=Date.now()
  let delivered=0,challenge,proof,consumed=false,session
  global.fetch=async(url,options)=>{
    const p=JSON.parse(options.body)
    assert.ok(!options.body.includes('example password'))
    if(url.includes('/otp?redirect_to=')){
      assert.equal(p.code_challenge_method,"s256")
      delivered++
      assert.equal(p.email,email)
      return Response.json({})
    }
    if(url.endsWith('/token?grant_type=pkce')){
      if(p.auth_code!=='00000000-0000-4444-bbbb-111111111111')return Response.json({}, {status:403})
      return Response.json({user:{email,email_confirmed_at:'today'},access_token:'mock'})
    }
    if(p.op==='start')return Response.json(p.address===email?{salt:'salt',setup:!proof}:false)
    if(p.op==='reserve'){
      if(proof && p.proof!==proof)return Response.json(false)
      challenge=p.ticket
      proof=p.proof
      return Response.json(true)
    }
    if(p.ticket!==challenge||consumed)return Response.json(false)
    if(p.op==='verify')return Response.json(email)
    if(p.op==='finish'){consumed=true;return Response.json(true)}
    throw Error('Unexpected request')
  }
  try {
    assert.equal(await begin('other@example.com','example password'),'invalid')
    assert.equal(await begin(email,'short'),'invalid')
    assert.equal(delivered,0)
    const ticket=await begin(email,'example password')
    assert.equal(delivered,1)
    assert.equal(isOwner(ticket),false)
    assert.equal(await unlock('a'.repeat(64),'00000000-0000-4444-bbbb-111111111111'),null)
    assert.equal(await unlock(ticket,'11111111-0000-4444-bbbb-111111111111'),null)
    session=await unlock(ticket,'00000000-0000-4444-bbbb-111111111111',now)
    assert.equal(await unlock(ticket,'00000000-0000-4444-bbbb-111111111111'),null)
    assert.equal(await begin(email,'another password'),'invalid')
    assert.equal(delivered,1)
  } finally { global.fetch=original }
  assert.ok(isOwner(session,now))
  const previous=process.env.X1_OWNER_COOKIE_GENERATION
  try {
    process.env.X1_OWNER_COOKIE_GENERATION=randomUUID()
    assert.equal(isOwner(session,now),false)
    assert.equal(await overview(session),null)
    global.fetch=async(url,{body})=>{
      const p=JSON.parse(body)
      if(p.op==='start')return Response.json({salt:'salt',setup:false})
      if(p.op==='reserve'){
        assert.equal(p.proof,proof)
        challenge=p.ticket
        return Response.json(true)
      }
      if(p.op==='verify')return Response.json(p.ticket===challenge ? email : false)
      if(url.includes('/token?'))return Response.json({user:{email,email_confirmed_at:'today'},access_token:'mock'})
      return Response.json(true)
    }
    const pending=await begin(email,'example password')
    process.env.X1_OWNER_COOKIE_GENERATION=randomUUID()
    const code='00000000-0000-4444-bbbb-111111111111'
    assert.equal(await unlock(pending,code,now),null)
    const fresh=await begin(email,'example password')
    assert.ok(isOwner(await unlock(fresh,code,now),now))
  } finally {
    global.fetch=original
    if(previous===undefined)delete process.env.X1_OWNER_COOKIE_GENERATION
    else process.env.X1_OWNER_COOKIE_GENERATION=previous
  }
  assert.equal(isOwner(session,now+lifetime*1000),false)
  assert.equal(await overview('1'+session),null)
  assert.equal(await overview(session.slice(0,-1)+(session.endsWith('e')?'d':'e')),null)
})
test("reports reject sensitive or unbounded data",async()=>{
  const {valid}=await import("../lib/metrics.mjs")
  const p={id:randomUUID(),platform:"Windows",version:"2.0.2-beta.27",startup:543,models:["API"],yuri:true,failed:false,crashed:false,upgraded:true}
  assert.ok(valid(p))
  assert.ok(valid({...p,platform:"Android",version:"0.5.2",startup:null}))
  for (const bad of [{prompt:"no"},{models:["private name"]},{id:"serial"},{startup:123456},{platform:"custom"},{version:"abc"},{yuri:1}])assert.ok(!valid({...p,...bad}))
})
