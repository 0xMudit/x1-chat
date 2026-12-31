// Pure client shared with Android. Store only consented, bounded daily summaries.
const endpoint = 'https://x1-chat-0x-mudit.vercel.app/api/metrics'
const day = () => new Date().toISOString().slice(0,10)
const newer = (a,b) => {
  const parts = v => v.replace('-beta.', '.').split('.').map(Number)
  const x=parts(a), y=parts(b)
  for(let i=0;i<4;i++){
    const d=(x[i]??Infinity)-(y[i]??Infinity)
    if(d) return d>0
  }
  return false
}
function createMetrics({platform,version,models,read,write,uuid,send=fetch,today=day}) {
  let record=null, timer, controller, active=false, dirty=false, attempt=0, startup=null
  try {
    const saved=read()
    if(saved && typeof saved.id==='string' && Array.isArray(saved.models))record=saved
  } catch {}
  function persist(){
    try { write(record);return true } catch { return false }
  }
  function schedule(ms=15000){
    if(!record || !active || timer || controller || !dirty)return
    timer=setTimeout(()=>{timer=null;void flush()},ms)
    timer.unref?.()
  }
  async function flush(){
    if(!record || !active || controller || !dirty || record.day!==today())return
    clearTimeout(timer);timer=null
    const snapshot=record, signal=new AbortController()
    controller=signal
    const timeout=setTimeout(()=>signal.abort(),10000)
    dirty=false
    try {
      const {id,models,yuri,upgraded,failed,crashed,startup}=snapshot
      const res=await send(endpoint,{method:'POST',redirect:'error',signal:signal.signal,
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id,platform,version,models,yuri,upgraded,failed,crashed,startup})})
      if(res.status!==204)throw Error()
      if(record===snapshot){
        dirty=false
        snapshot.sent=true
        persist()
      }
      if(controller===signal)attempt=0
    } catch {
      if(controller===signal){dirty=true;attempt=Math.min(5,attempt+1)}
    } finally {
      clearTimeout(timeout)
      if(controller===signal){
        controller=null
        schedule(attempt?Math.min(3600000,60000*2**attempt):30000)
      }
    }
  }
  function update(type,value){
    if(!record)return
    const date=today(), rollover=date!==record.day
    if(rollover)active=false
    if(type==='active'||type==='model'||type==='yuri')active=true
    let next=rollover?{id:record.id,day:date,models:[],yuri:false,failed:false,crashed:false,upgraded:false,startup:null}:{...record}
    if(rollover && record.sent===false){
      next.upgraded=!!record.upgraded
      next.failed=!!record.failed
      next.crashed=!!record.crashed
    }
    if(typeof record.version==='string' && newer(version,record.version)) next.upgraded=true
    next.version=version
    if(type==='model'){
      const key=models.includes(value)||value==='API'?value:'Other local'
      if(!next.models.includes(key))next.models=[...next.models,key]
    }
    if(['yuri','failed','crashed'].includes(type))next[type]=true
    if(active && startup && next.startup===null){next.startup=startup;startup=null}
    if(JSON.stringify(next)!==JSON.stringify(record)){
      record={...next,sent:false}
      persist()
    }
    if(!record.sent)dirty=true
    schedule(type==='active'?1200:15000)
  }
  function consent(on) {
    if(on===true && !record){
      try { record={id:uuid()} } catch { return false }
      if(!persist()){record=null;return false}
      update('active')
    } else if(on===false){
      clearTimeout(timer);timer=null;controller?.abort();controller=null
      dirty=false;active=false;attempt=0;record=null;startup=null
      if(!persist())throw Error('Could not remove consent. Check device storage.')
    }
    return !!record
  }
  return {enabled:()=>!!record,consent,update,flush,
    ready(ms){ if(record && ms>0 && ms<=120000) startup=Math.max(1,Math.round(ms)) }}
}
module.exports={createMetrics}
