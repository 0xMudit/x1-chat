import { createHash, createHmac, timingSafeEqual, randomBytes, scrypt } from "node:crypto"

export const cookieName = "__Host-x1-owner-v2"
export const pendingName = "__Host-x1-challenge"
export const lifetime = 8 * 60 * 60
export function config() {
  const c = JSON.parse(process.env.X1_ANALYTICS || "{}")
  if (!/^https:\/\/[a-z]{20}\.supabase\.co$/.test(c.url) || !c.key ||
      ![c.session,c.read,c.write].every(v => typeof v === "string" && /^[a-f0-9]{64}$/.test(v))) {
    throw Error("Analytics unavailable")
  }
  return c
}
const hash = v => createHash("sha256").update(v).digest("hex")
const sign = (key, text) => createHmac("sha256", key).update(text).digest("hex")
// Rotate browser proofs without changing the stored password verifier.
function ownerProof(value) {
  const generation=process.env.X1_OWNER_COOKIE_GENERATION
  return generation ? sign(config().session,JSON.stringify(['owner-generation',generation,value])) : value
}
const same = (a,b) => a.length===b.length && timingSafeEqual(Buffer.from(a,"utf8"),Buffer.from(b,"utf8"))
function gate(op,args) {
  const c=config()
  return rpc(c,'x1_owner_gate',{secret:c.read,op,...args})
}
function emailRequest(action,body){
  const c=config()
  return fetch(c.url+'/auth/v1/'+action,{
    method:'POST',headers:{apikey:c.key,'content-type':'application/json'},
    body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)
  })
}
export async function begin(email,password) {
  if(typeof email!=='string'||typeof password!=='string'||password.length<12||password.length>128||email.length>254)return 'invalid'
  const address=email.trim().toLowerCase()
  const info=await gate('start',{address})
  if(!info?.salt)return info==='limited'?'limited':'invalid'
  const derived=await new Promise((resolve,reject)=>scrypt(password,info.salt,32,
    {N:131072,r:8,p:1,maxmem:192*1024*1024},(e,key)=>e?reject(e):resolve(key)))
  const proof=sign(config().session,derived)
  const nonce=randomBytes(32).toString('hex')
  const ticket=hash(ownerProof(nonce))
  const accepted=await gate('reserve',{address,proof,ticket})
  if(accepted!==true)return accepted==='limited'?'limited':'invalid'
  const callback='https://x1-chat-0x-mudit.vercel.app/admin/confirm'
  const response=await emailRequest('otp?redirect_to='+encodeURIComponent(callback),{
    email:address,create_user:info.setup===true,
    code_challenge:createHash('sha256').update(nonce).digest('base64url'),code_challenge_method:'s256'
  })
  if(!response.ok) {
    await gate('cancel',{ticket})
    return response.status===429?'limited':'mail'
  }
  return nonce
}
export async function unlock(nonce,code,now=Date.now()) {
  if(typeof nonce!=='string'||!/^[a-f0-9]{64}$/.test(nonce)||typeof code!=='string'||!/^[a-zA-Z0-9_-]{20,256}$/.test(code))return null
  const ticket=hash(ownerProof(nonce))
  const address=await gate('verify',{ticket})
  if(typeof address!=='string'||!address.includes('@'))return null
  const response=await emailRequest('token?grant_type=pkce',{auth_code:code,code_verifier:nonce})
  if(!response.ok)return null
  const result=await response.json()
  if(result.user?.email?.toLowerCase()!==address || !result.user.email_confirmed_at || !result.access_token)return null
  if(await gate('finish',{ticket,address})!==true)return null
  const c=config()
  const body = (now + lifetime*1000)+"."+randomBytes(16).toString("hex")
  return body+"."+sign(c.session,ownerProof('owner-v2|'+body))
}
export function isOwner(token, now = Date.now()) {
  if (!token || !/^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)) return false
  const [expires,nonce,mac] = token.split(".")
  return Number(expires)>now && same(mac,sign(config().session,ownerProof("owner-v2|"+expires+"."+nonce)))
}

const models = new Set(["Qwen3.5-0.8B","Qwen3.5-2B","Qwen3.5-4B","Qwen3.5-9B","Qwen3.6-21B","Qwen3.6-27B","Qwen3.6-40B","SmolVLM-256M","LFM3-VL-2B","Qwen3-VL-12B","Qwen4-35B-A3B","Qwen3.5-2B-Vision","Qwen3.5-4B-Vision","Qwen3.5-9B-Vision","Qwen3.6-27B-Vision","Other local","API"])
const flags = ["yuri","crashed","upgraded","failed"]
export function valid(p) {
  return !!p && typeof p==="object" && Object.keys(p).length===9 &&
    typeof p.id==="string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(p.id) &&
    ["Windows","Android"].includes(p.platform) && typeof p.version==="string" &&
    /^\d{1,3}\.\d{1,3}\.\d{1,3}(-beta\.\d{1,4})?$/.test(p.version) &&
    flags.every(k=>typeof p[k]==="boolean") && Array.isArray(p.models) &&
    p.models.length<=models.size && p.models.every(m=>models.has(m)) &&
    (p.startup===null || (Number.isInteger(p.startup) && p.startup>0 && p.startup<=120000))
}
async function rpc(c,fn,args) {
  const res = await fetch(c.url+"/rest/v1/rpc/"+fn,{
    method:"POST", headers:{apikey:c.key,"content-type":"application/json"},
    body:JSON.stringify(args), cache:"no-store", redirect:"error", signal:AbortSignal.timeout(9000)
  })
  if (!res.ok) throw Error("Metrics request failed")
  return res.json()
}
export async function checkIn(data, ip) {
  if (!valid(data)) return 400
  const c = config()
  const {id,...payload}=data
  // This short-lived abuse budget rotates daily. No network address reaches the database.
  const bucket_id=sign(c.write,new Date().toISOString().slice(0,10)+"|"+ip)
  return await rpc(c,"x1_report",{secret:c.write,installation:hash(id),bucket_id,payload}) ? 204 : 429
}
export async function overview(token) {
  if (!isOwner(token)) return null
  const c=config()
  return rpc(c,"x1_overview",{secret:c.read})
}
