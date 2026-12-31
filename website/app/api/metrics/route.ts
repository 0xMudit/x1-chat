import { checkIn } from "@/lib/metrics.mjs"

export const dynamic = "force-dynamic"
export async function POST(request: Request) {
  const end = (status:number) => new Response(null,{status,headers:{"Cache-Control":"no-store"}})
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return end(415)
  if (Number(request.headers.get("content-length"))>1024 || !request.body) return end(413)
  let data
  try {
    const reader=request.body.getReader()
    const buf=new Uint8Array(1024)
    let size=0
    for (;;) {
      const {done,value}=await reader.read()
      if (done) break
      if (size+value.length>buf.length) { await reader.cancel(); return end(413) }
      buf.set(value,size)
      size+=value.length
    }
    data=JSON.parse(new TextDecoder().decode(buf.subarray(0,size)))
  } catch { return end(400) }
  try {
    return end(await checkIn(data,request.headers.get("x-real-ip") || "local"))
  } catch { return end(503) }
}
