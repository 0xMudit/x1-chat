import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { cookieName, lifetime, pendingName, unlock } from "@/lib/metrics.mjs"

export const dynamic="force-dynamic"
export async function GET(request:Request) {
  const url=new URL(request.url)
  let token=null
  try {
    token=await unlock((await cookies()).get(pendingName)?.value,url.searchParams.get("code"))
  } catch { /* Never expose the callback code or provider error. */ }
  const destination=new URL(token?"/admin/analytics":"/admin/analytics?error=code",url)
  const reply=NextResponse.redirect(destination,303)
  reply.headers.set("Cache-Control","private, no-store")
  reply.headers.set("Referrer-Policy","no-referrer")
  if(token){
    const opts={httpOnly:true,secure:true,path:"/",sameSite:"lax" as const}
    reply.cookies.set(cookieName,token,{...opts,maxAge:lifetime})
    reply.cookies.set(pendingName,"",{...opts,maxAge:0})
  }
  return reply
}
