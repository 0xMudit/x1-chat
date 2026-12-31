export function runExample(source:string,test:string,signal:AbortSignal):Promise<string>{
 signal.throwIfAborted()
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./debug.worker.ts',import.meta.url))
  const cancel=()=>finish('',new Error('Debugging stopped.'))
  const timer=setTimeout(()=>finish('',new Error('The isolated check timed out.')),7000)
  function finish(issue:string,error?:Error){
   clearTimeout(timer)
   signal.removeEventListener('abort',cancel)
   worker.terminate()
   if(error)reject(error)
   else resolve(issue)
  }
  signal.addEventListener('abort',cancel,{once:true})
  worker.onmessage=({data})=>typeof data?.issue==='string'?finish(data.issue):finish('',new Error('The isolated check is unavailable.'))
  worker.onerror=()=>finish('',new Error('Could not start the isolated check.'))
  worker.postMessage({source,test})
 })
}

interface Job{
 source:string;file:string;test:string;signal:AbortSignal
 syntax:(input:string)=>Promise<string>
 generate:(source:string,problem:string,attempt:number)=>Promise<string>
 report:(message:string)=>void
 example?:typeof runExample
}
export async function debugFile(job:Job){
 const {file,source,test,signal,syntax,generate,report,example=runExample}=job
 if(!/\.(?:c?js|json)$/i.test(file)||!source.trim()||source.length>5000||test.length>350)
  throw Error('Choose a JS or JSON file up to 5,000 characters.')
 if(test.trim()&&/\.json$/i.test(file))throw Error('JSON supports syntax checks only.')
 let draft=source
 const seen=new Set([source.trim()])
 for(let attempt=0;attempt<=3;attempt++){
   signal.throwIfAborted()
   const checked=await syntax(draft)
   signal.throwIfAborted()
   const issue=checked!=='Syntax check passed.'?checked:test.trim()?await example(draft,test,signal):''
   signal.throwIfAborted()
   if(!issue)return {draft,attempt}
   if(attempt===3)throw Error('Stopped after three attempts. '+issue+' The file is unchanged.')
   report('Attempt '+(attempt+1)+' of 3 · '+issue)
   const answer=await generate(draft,issue,attempt+1)
   signal.throwIfAborted()
   const clean=answer.trim().replace(/^```[^\n]*\n|\n```$/g,'').replace(/\r?\n/g,source.includes('\r\n')?'\r\n':'\n')
   if(!clean.trim()||clean.length>8000||seen.has(clean.trim()))throw Error('No new usable fix. '+issue+' The file is unchanged.')
   seen.add(clean.trim())
   draft=clean+(source.endsWith('\n')?(source.endsWith('\r\n')?'\r\n':'\n'):'')
 }
 throw Error('No fix found.')
}
