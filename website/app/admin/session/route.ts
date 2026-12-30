import { NextResponse } from "next/server"
import { cookieName, lifetime, unlock } from "@/lib/metrics.mjs"

export async function POST(req:Request) {
  const url=new URL(req.url)
  if (req.headers.get("origin")!==url.origin ||
      req.headers.get("content-type")?.split(";")[0]!=="application/x-www-form-urlencoded" ||
      Number(req.headers.get("content-length") || Infinity)>512) return new Response(null,{status:403})
  const form=new URLSearchParams(await req.text())
  const logout=form.get("action")==="out"
  let token=null
  try { if (!logout) token=await unlock(form.get("password")) } catch { return new Response("Owner access unavailable",{status:503}) }
  const reply=NextResponse.redirect(new URL("/admin/analytics"+(!token&&!logout?"?denied=1":""),url),303)
  reply.headers.set("Cache-Control","private, no-store")
  reply.cookies.set(cookieName,token||"",{httpOnly:true,secure:true,path:"/",sameSite:"strict",maxAge:token?lifetime:0})
  return reply
}
