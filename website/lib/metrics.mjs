import { createHash, createHmac, timingSafeEqual, randomBytes } from "node:crypto"

export const cookieName = "__Host-x1-owner"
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
const same = (a,b) => a.length===b.length && timingSafeEqual(Buffer.from(a,"utf8"),Buffer.from(b,"utf8"))
export async function unlock(password, now = Date.now()) {
  const c = config()
  if (typeof password !== "string" || !/^[0-9a-f]{20}$/.test(password.trim())) return null
  if (await rpc(c,"x1_redeem",{secret:c.read,code_hash:hash(password.trim())}) !== true) return null
  const body = (now + lifetime*1000)+"."+randomBytes(16).toString("hex")
  return body+"."+sign(c.session,body)
}
export function isOwner(token, now = Date.now()) {
  if (!token || !/^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)) return false
  const [expires,nonce,mac] = token.split(".")
  return Number(expires)>now && same(mac,sign(config().session,expires+"."+nonce))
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
