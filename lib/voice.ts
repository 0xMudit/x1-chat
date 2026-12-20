import {useDesk} from './workspace'
let worker:Worker|undefined,ctx:AudioContext|undefined,last:AudioBufferSourceNode|undefined
let turn=0,cancel:(()=>void)|undefined,idle:ReturnType<typeof setTimeout>
export function quiet(){
 turn++;cancel?.();last?.stop();last=undefined;cancel=undefined
 worker?.terminate();worker=undefined
 void window.yuri?.silence()
 void window.yuri?.interrupt()
}
export function chime(){
 if(!useDesk.getState().chime)return
 const ac=ctx??=new AudioContext()
 const osc=ac.createOscillator(),gain=ac.createGain()
 osc.frequency.value=740;gain.gain.value=.055;gain.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.14)
 osc.connect(gain);gain.connect(ac.destination);osc.start();osc.stop(ac.currentTime+.15)
}
function predict(text:string,speed:number,mix:number){
 if(window.yuri?.synthesize)return window.yuri.synthesize({text,speed,mix})
 return new Promise<Float32Array>((ok,fail)=>{
  worker??=new Worker('/yuri/speech.js')
  const expiry=setTimeout(()=>fail(Error('Voice timeout')),55000)
  cancel=()=>{clearTimeout(expiry);fail(Error('Stopped'))}
  worker.onmessage=({data})=>{clearTimeout(expiry);if(data.error)fail(Error(data.error));else ok(data.audio)}
  worker.onerror=()=>{clearTimeout(expiry);fail(Error('Voice worker unavailable'))}
  worker.postMessage({text,speed,mix})
 })
}
export async function say(message:string,live=false){
 const token=++turn
 const {voice,speed,barge}=useDesk.getState()
 const neural=['Yuri','Heart','Bella'].includes(voice)
 const api=window.yuri!
 const input=message.replace(/[`*#_]/g,'').replace(/\s+/g,' ').trim().slice(0,5000)
 const parts=input.match(/.{1,65}(?:[.!?;]\s+|$)|.{1,110}(?:\s+|$)|.{1,110}/g)||[]
 clearTimeout(idle)
 if(live&&barge)void api.barge(true).then(hit=>{if(hit&&turn===token)quiet()})
 try{
  if(!neural){
   for(const text of parts)if(turn!==token||!await api.speak({text,name:voice,rate:Math.round((speed-1)*9)}))return turn!==token
   return true
  }
  const ac=ctx??=new AudioContext()
  await ac.resume()
  let playback=Promise.resolve()
  for(const text of parts){
    if(turn!==token)return true
    const audio=await predict(text,speed,voice==='Yuri'?.77:voice==='Heart'?1:0)
    await playback
    if(turn!==token)return true
    const buffer=ac.createBuffer(1,audio.length,24000)
    buffer.getChannelData(0).set(audio)
    const source=ac.createBufferSource()
    source.buffer=buffer;source.connect(ac.destination);last=source
    playback=new Promise<void>(resolve=>{source.onended=()=>resolve()})
    source.start()
  }
  await playback;return true
 }catch{
  if(token!==turn)return true
  worker?.terminate();worker=undefined
  return api.speak(input.slice(0,650))
 }finally{
  if(live&&barge&&turn===token)void api.barge(false)
  if(token===turn){last=undefined;cancel=undefined;idle=setTimeout(()=>{worker?.terminate();worker=undefined},90000)}
 }
}
