export async function localAnswer(model:string,text:string,signal:AbortSignal):Promise<string>{
 const res=await fetch('/api/chat',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({model,cache:false,messages:[{role:'user',content:text}],options:{num_predict:600}})})
 if(!res.ok)throw Error('The local model is unavailable.')
 const rows=(await res.text()).trim().split('\n').map(s=>JSON.parse(s))
 if(!rows.at(-1)?.done||rows.some(row=>row.error))throw Error('Incomplete local answer.')
 return rows.map(row=>row.message?.content||'').join('')
}
