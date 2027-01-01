"use client"
import {useState} from 'react'
import {unseal,exportFile,type Transfer} from '../../lib/transfer'
import styles from './sync.module.css'

export default function Sync(){
 const [data,set]=useState<Transfer>(),[password,key]=useState(''),[note,text]=useState('')
 const [message,status]=useState(''),[busy,wait]=useState(false)
 async function run(fn:()=>Promise<void>){
  wait(true);status('')
  try{await fn()}catch{status('Check the passphrase, file and message size. Nothing was sent.')}finally{wait(false)}
 }
 return <main id="main-content" tabIndex={-1} className={styles.wrap}>
  <small>WINDOWS + ANDROID / BETA 35</small>
  <h1>Take a chat with you.</h1>
  <p>Open a file from Studio → Sync. Your browser decrypts it locally. Add notes and export an updated copy for your PC. Keep the passphrase separate from the file.</p>
  <label>Transfer passphrase<input type="password" autoComplete="off" placeholder="At least 12 characters" maxLength={256} disabled={busy} value={password} onChange={e=>key(e.target.value)}/></label>
  {!data?<><input type="file" aria-label="Encrypted X1 chat" disabled={busy||password.trim().length<12} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void run(async()=>set(await unseal(file,password)))}}/>
  <button disabled={busy} onClick={()=>set({title:'Mobile notes',messages:[],notes:[]})}>Start a mobile note</button></>:<>
  <h2>{data.title}</h2>
  {data.messages.map((m,i)=><article key={i} style={{fontSize:data.prefs?.font,padding:data.prefs?.compact?10:20}}><b>{m.role==='user'?'You':'X1 Chat'}</b><p>{m.content}</p></article>)}
  <textarea placeholder="Add a message for your PC" maxLength={4000} value={note} onChange={e=>text(e.target.value)}/>
  <button disabled={busy||!note.trim()||data.messages.length>=500} onClick={()=>{set({...data,messages:[...data.messages,{role:'user',content:note.trim()}]});text('')}}>Add message</button>
  <details><summary>Preferences & memory</summary>
   <label>Font size<input type="range" min="12" max="24" value={data.prefs?.font||16} onChange={e=>set({...data,prefs:{font:+e.target.value,compact:!!data.prefs?.compact}})}/></label>
   <button onClick={()=>set({...data,prefs:{font:data.prefs?.font||16,compact:!data.prefs?.compact}})}>{data.prefs?.compact?'Use comfortable spacing':'Use compact spacing'}</button>
   <label>Memory notes, one per line<textarea value={data.notes.join('\n')} onChange={e=>set({...data,notes:e.target.value.split('\n').slice(0,24).map(v=>v.slice(0,240))})}/></label>
  </details>
  <p>Add any pending message before saving. Import the new file in Studio to continue on Windows.</p>
  <button disabled={busy||!!note.trim()||!data.messages.length||password.trim().length<12} onClick={()=>void run(async()=>{await exportFile({...data,notes:data.notes.filter(n=>n.trim())},password);status('Encrypted copy created.')})}>Save encrypted copy</button>
  <button onClick={()=>{set(undefined);key('');text('');status('')}}>Close & clear</button></>}
  <p role="status">{busy?'Working locally…':message}</p>
 </main>
}
