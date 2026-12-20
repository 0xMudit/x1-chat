import {useEffect,useState,useRef} from 'react'
import {useDesk,saveDesk} from '@/lib/workspace'
import {say,quiet} from '@/lib/voice'
import {Button} from './ui/button'
export function VoiceTools({busy,live,review}:{busy:boolean;live:boolean;review:(s:string)=>void}){
 const d=useDesk()
 const [data,set]=useState<{devices:string[];voices:string[];languages:string[]}>({devices:[],voices:[],languages:[]})
 const [status,info]=useState(''),[playing,play]=useState(false),[held,hold]=useState(false)
 const pending=useRef(false)
 useEffect(()=>{let alive=true;void window.yuri!.devices().then(v=>{if(alive)set(v)}).catch(()=>info('Windows voice information unavailable.'))
 return ()=>{alive=false;if(pending.current)void window.yuri?.release()}},[])
 async function start(){
  if(busy||live||pending.current)return
  pending.current=true;hold(true);info('Hold until you see Listening…')
  const off=window.yuri!.onReady(()=>info('Listening… Release to review.'))
  try{const r=await window.yuri!.hold()
   if(r.text){review(r.text);info('Check the words, then send.')}else info(r.error||'No speech detected.')
  }finally{pending.current=false;off();hold(false)}
 }
 const end=()=>{if(pending.current)void window.yuri?.release()}
 return <details className="rounded-xl border p-3 text-xs">
 <summary className="cursor-pointer font-medium">Voice &amp; microphone · {d.voice}</summary>
 <div className="mt-3 grid gap-3">
 <div className="flex items-center gap-2"><select aria-label="Reply voice" className="min-w-0 flex-1 rounded-lg border bg-background p-2" value={d.voice} disabled={playing||busy} onChange={e=>saveDesk({voice:e.target.value})}>
 <option value="Yuri">Yuri · Film voice</option><option>Heart</option><option>Bella</option>{data.voices.map(v=><option key={v}>{v}</option>)}</select>
 <Button variant="outline" size="sm" disabled={busy||held} onClick={async()=>{if(playing){quiet();play(false);return}play(true);try{await say('Hi! I’m Yuri. What are we working on today?')}finally{play(false)}}}>{playing?'Stop preview':'Preview'}</Button></div>
 <label className="flex items-center gap-2">Speed <input className="flex-1" type="range" min=".75" max="1.35" step=".05" value={d.speed} onChange={e=>saveDesk({speed:+e.target.value})}/>{d.speed}×</label>
 <select aria-label="Microphone" disabled={busy||live||held} value={d.device} onChange={e=>saveDesk({device:e.target.value})} className="rounded-lg border bg-background p-2">
 <option value="">Default Windows microphone</option>{data.devices.map(v=><option key={v}>{v}</option>)}</select>
 <div className="flex gap-2"><Button variant="outline" size="sm" disabled={busy||live||held||playing} onClick={async()=>{
 info('Speak for two seconds…')
 try{const {peak}=await window.yuri!.meter();info(peak>300?'Sound detected · peak '+Math.round(peak*100/32768)+'%':'No clear signal. Check the input and permissions.')}catch{info('Microphone unavailable. Try a different input.')}
 }}>Test mic</Button>
 <Button size="sm" disabled={busy||live||playing} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);void start()}} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={e=>{if(e.key===' '&&!e.repeat)void start()}} onKeyUp={e=>{if(e.key===' ')end()}} onBlur={end}>{held?'Release to review':'Hold to talk'}</Button></div>
 <span role="status">{status||'Windows recognition · '+(data.languages.join(', ')||'checking…')}</span>
 <label><input type="checkbox" checked={d.chime} onChange={e=>saveDesk({chime:e.target.checked})}/> Chime after Hey Yuri</label>
 <label><input type="checkbox" checked={d.barge} onChange={e=>saveDesk({barge:e.target.checked})}/> Listen for “Wait” during live replies · use headphones</label>
 </div></details>
}
