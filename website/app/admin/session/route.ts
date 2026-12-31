import { NextResponse } from "next/server"
import { begin, cookieName, lifetime, pendingName } from "@/lib/metrics.mjs"
import { cookies } from "next/headers"

export async function POST(req:Request) {
  const url=new URL(req.url)
  if (req.headers.get("origin")!==url.origin ||
      req.headers.get("content-type")?.split(";")[0]!=="application/x-www-form-urlencoded" ||
      Number(req.headers.get("content-length") || Infinity)>4096) return new Response(null,{status:403})
  const form=new URLSearchParams(await req.text())
  const action=form.get("action")
  const pending=(await cookies()).get(pendingName)?.value
  function redirect(error="",challenge="",session=""){
    const reply=NextResponse.redirect(new URL("/admin/analytics"+(error?"?error="+error:""),url),303)
    reply.headers.set("Cache-Control","private, no-store")
    const opts={httpOnly:true,secure:true,path:"/",sameSite:"lax" as const}
    reply.cookies.set(cookieName,session,{...opts,maxAge:session?lifetime:0})
    if(challenge!==pending || !challenge)reply.cookies.set(pendingName,challenge,{...opts,maxAge:challenge?600:0})
    return reply
  }
  try {
    if(action==="out")return redirect()
    if(action==="start"){
      const result=await begin(form.get("email"),form.get("password"))
      return /^[a-f0-9]{64}$/.test(result)?redirect("",result):redirect(result)
    }
    return redirect("invalid")
  } catch {return redirect("unavailable",pending)}
}
