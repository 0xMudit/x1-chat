// Keep a single contiguous prefix on disk, including on pause or disconnect.
// A server ignoring Range can stream the entire response without a second GET.
const MiB=1024*1024
async function receive({url,limit,offset,request,signal,headers,write,progress,touch,parallel=true}){
  const remaining=limit-offset
  const split=parallel && remaining>=MiB && remaining<=24*MiB
  const stride=split?Math.ceil(remaining/3):remaining
  let received=offset, written=offset
  const get=(target,start,end,range)=>request(target,{signal,headers:{
    ...headers,...(range?{Range:'bytes='+start+'-'+(end-1)}:{})
  }})
  async function read(res,start,end,partial,sink){
    if(!res.ok||!res.url.startsWith('https://'))throw Error('Update service unavailable')
    if(partial && (res.status!==206 || res.headers.get('content-range')!=='bytes '+start+'-'+(end-1)+'/'+limit))
      throw Error('Range unavailable')
    let cursor=start
    for await(const chunk of res.body){
      signal.throwIfAborted()
      touch()
      cursor+=chunk.length
      if(cursor>end)throw Error('Update too large')
      await sink(chunk)
      received+=chunk.length
      progress(received,limit)
    }
    if(cursor!==end)throw Error('Short download')
  }
  async function append(bytes){
    signal.throwIfAborted()
    await write(bytes)
    written+=bytes.length
  }
  const first=await get(url,offset,offset+stride,split||offset>0)
  if(!first.ok||!first.url.startsWith('https://'))throw Error('Update service unavailable')
  if(offset && first.status===200)throw Error('Range unavailable')
  if(!split || first.status!==206){
    await read(first,offset,limit,offset>0||first.status===206,append)
  }else{
    const rest=[[],[]]
    // Hold at most two 8 MiB segments. Write them only after all ranges
    // have completed, so aborting never leaves holes in the saved prefix.
    const jobs=[read(first,offset,offset+stride,true,append)]
    for(let i=1;i<3;i++){
      const start=offset+i*stride,end=Math.min(start+stride,limit)
      jobs.push(get(first.url,start,end,true).then(res=>read(res,start,end,true,b=>rest[i-1].push(b))))
    }
    const results=await Promise.allSettled(jobs)
    const failed=results.find(r=>r.status==='rejected')
    if(failed)throw failed.reason
    for(const chunks of rest)await append(Buffer.concat(chunks))
  }
  return written
}
module.exports={receive}
