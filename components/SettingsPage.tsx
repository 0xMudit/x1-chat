'use client'
import {Design} from './Refined'
import {useLook,setLook} from '@/lib/refined'
import {MicTest} from './VoiceTools'
import { confirmAction, confirmClearMemory } from '@/lib/dialogs'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ShieldCheck, ArrowLeft, AudioLines, Cpu, MessageSquare, Monitor, RefreshCw } from 'lucide-react'
import { DEFAULTS, useStore } from '@/store'
import { saveDesk, useDesk } from '@/lib/workspace'
import type { Settings } from '@/types'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Switch } from './ui/switch'
import { Textarea } from './ui/textarea'
import { UpdateButton } from './UpdateBanner'
import { X1Mark } from './X1Mark'
import {ApiModels} from './ApiModels'
import {Skills} from './Skills'
import {Sparkles,Cloud} from 'lucide-react'
import { Connections } from './Connections'
import { Unplug } from 'lucide-react'
import metadata from '../package.json'
import './settings.css'

const pages = [
  { title: 'Appearance', icon: Monitor, detail: 'Choose how X1 Chat looks on this device.' },
  { title: 'Chat', icon: MessageSquare, detail: 'Changes save automatically and apply to your next message.' },
  { title: 'Local model', icon: Cpu, detail: 'Manage how the model uses your computer.' },
  { title: 'Yuri', icon: AudioLines, detail: 'Choose the voice you hear and the microphone Yuri uses.' },
  { title: 'Connections', icon: Unplug, detail: 'Connect tools to chat and Yuri. Manage access and saved approvals.' },
  { title: 'Updates', icon: RefreshCw, detail: 'Manage updates for the Windows beta.' },
  { title:'Skills', icon:Sparkles, detail:'Use a slash command in chat to apply instructions to one message. Type /cmd for local folder commands.' },
  { title:'API models', icon:Cloud, detail:'Use an API key or keep chatting locally.' },
  { title:'Privacy', icon:ShieldCheck, detail:'Choose what you share with X1 Chat.' },
] as const

function Row({ title, hint, children, wide }: { title: string; hint: string; children: ReactNode; wide?: boolean }) {
  return <div className={'pref-row' + (wide ? ' pref-wide' : '')}>
    <div><strong>{title}</strong><p>{hint}</p></div>
    {children}
  </div>
}

function Toggle({ title, hint, value, change }: { title: string; hint: string; value: boolean; change: (v: boolean) => void }) {
  return <Row title={title} hint={hint}>
    <Switch aria-label={title} checked={value} onCheckedChange={change} />
  </Row>
}

function Appearance() {
  const { font, calm, contrast, accent, compact } = useDesk()
  return <>
    <Design/>
    <h3>Display</h3>
    <Row title="Text size" hint="Adjust the size of chat text and controls." wide>
      <label className="pref-slider"><input aria-label="Text size" type="range" min="13" max="21" value={font}
        onChange={e => saveDesk({ font: +e.target.value }, 120)} /><span>{font} px</span></label>
    </Row>
    <Row title="Accent color" hint="Choose a highlight for buttons and controls."><select aria-label="Accent color" value={accent} onChange={e=>{setLook({tint:''});saveDesk({accent:e.target.value})}}><option value="sunrise">Sunrise</option><option value="lagoon">Lagoon</option><option value="iris">Iris</option></select></Row>
    <Toggle title="Compact replies" hint="Use less vertical space between paragraphs." value={compact} change={compact=>saveDesk({compact})}/>
    <Toggle title="High contrast" hint="Make borders and secondary text easier to see." value={contrast} change={contrast => saveDesk({ contrast })} />
    <Toggle title="Reduce motion" hint="Limit animations and transitions." value={calm} change={calm => saveDesk({ calm })} />
  </>
}

const personalities = {
  Tutor: 'Teach in small steps. Ask a question to check understanding.',
  Editor: 'Edit concisely and preserve my meaning.',
  Developer: 'Give working code, tests and concise explanations.',
}

function updateChat(change: Partial<Settings>) {
  const { settings, setSettings } = useStore.getState()
  setSettings({ ...settings, ...change })
}

function Personalization() {
  const { projectMemory,recallPrompts,compressHistory,folders,suggestions, memoryOn, memories, autoWeather, learnSuggestions, promptHistory, reviewMemory } = useDesk()
  const without=(text:string)=>promptHistory.filter(p=>p.text.toLowerCase()!==text.toLowerCase())
  return <>
    <h3>Personalization</h3>
    <div className="pref-memory">
    <Toggle title="Prompt suggestions" value={suggestions} change={suggestions=>saveDesk({suggestions})}
      hint="Press Tab to complete a draft or Esc to dismiss suggestions."/>
    <Toggle title="Local memory" value={memoryOn} change={memoryOn=>saveDesk({memoryOn})}
      hint="Use preferences and up to eight recent questions in saved chats. Temporary chats always skip memory."/>
    <Toggle title="Separate project memories" value={projectMemory} change={projectMemory=>saveDesk({projectMemory})}
      hint="Use memories and suggestions only from chats in this category. Moving a chat moves its memories. Uncategorized chats share a space."/>
    <Toggle title="Related prompts" value={recallPrompts} change={recallPrompts=>saveDesk({recallPrompts})}
      hint="Also use related questions from learned suggestions in local answers when memory and learning are on. No temporary chats."/>
    <Toggle title="Long chat recap" value={compressHistory} change={compressHistory=>saveDesk({compressHistory})}
      hint="Keep short highlights of older turns that no longer fit the local model. Your original messages stay intact."/>
    <Toggle title="Review new memories"  hint="Ask before remembering preferences. Skip automatic question memories. Prompt suggestions have separate controls." value={reviewMemory} change={reviewMemory=>saveDesk({reviewMemory})}/>
    <p className="pref-help">{memoryOn ? 'Try “I prefer short answers”. Avoid saving sensitive details.' : 'Memory is paused. Saved items are kept until you remove them.'}</p>
    {!!memories.length && <details><summary>Review memory <span>{memories.length} of 24</span></summary>
      {memories.map((item,i)=><div key={i} className="memory-item">
        <span className="w-20 text-xs text-muted-foreground">{item.key}{projectMemory&&<small className="block truncate" title={folders[item.chat]}>{folders[item.chat]||'General'}</small>}</span>
        <Input aria-label={'Edit memory '+(i+1)} maxLength={240} value={item.text} onChange={e=>saveDesk({
          promptHistory:without(item.text),memories:memories.map((m,n)=>n===i?{...m,text:e.target.value}:m)
        },150)}/>
        <Button size="sm" variant="ghost" aria-label={'Forget memory '+(i+1)} onClick={()=>saveDesk({promptHistory:without(item.text),memories:memories.filter((_,n)=>n!==i)})}>Forget</Button>
      </div>)}
      <Button size="sm" variant="outline" className="mt-3" onClick={async()=>{
        if(await confirmClearMemory())saveDesk({memories:[],promptHistory:[]})
      }}>Clear memory</Button>
    </details>}
    <Toggle title="Learn from sent prompts" value={learnSuggestions} change={learnSuggestions=>saveDesk({learnSuggestions})}
      hint={suggestions && memoryOn ? 'Use up to 40 short prompts on this PC to suggest frequent wording. Temporary chats are excluded.' : 'Paused. Turn on Prompt suggestions and Local memory to use this.'}/>
    {!!promptHistory.length && <details><summary>Learned suggestions <span>{promptHistory.length} of 40</span></summary>
      {promptHistory.map(({chat,text,uses},i)=><div key={chat+':'+text} className="memory-item">
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{text}</span>
        <span className="text-xs text-muted-foreground">×{uses}</span>
        <Button size="sm" variant="ghost" aria-label={'Forget suggestion '+(i+1)} onClick={()=>saveDesk({promptHistory:without(text)})}>Forget</Button>
      </div>)}
      <Button size="sm" variant="outline" className="mt-3" onClick={async()=>{
        if(await confirmAction('Clear learned suggestions?', 'Clear suggestions', {kind:'danger',label:'Personalization',note:'Your chats and local memory will stay on this PC.'}))saveDesk({promptHistory:[]})
      }}>Clear learned suggestions</Button>
    </details>}
    </div>
    <h3>Search online</h3>
    <Toggle title="Automatic weather" value={autoWeather} change={autoWeather=>saveDesk({autoWeather})}
      hint="For personal, non-commercial use. Send the city to Open-Meteo without asking each time. Temporary chats still ask."/>
    <p className="pref-help">Ask for an online search in your message. For broader web results, connect Brave Search in Connections and use @Brave.</p>
  </>
}

function Chat() {
  const settings = useStore(s => s.settings)
  const prompts = useDesk(s => s.prompts)
  const options: Record<string, string> = { ...personalities, ...prompts }
  const [name, setName] = useState('')
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const system = draft ?? settings.system
  function savePrompt() {
    if (draft !== null && draft !== settings.system) updateChat({ system: draft })
    setDraft(null)
  }
  // Also commit a focused editor on native back navigation.
  const pending = useRef<string | null>(null)
  pending.current = draft
  useEffect(() => () => {
    if (pending.current !== null && pending.current !== useStore.getState().settings.system)
      updateChat({ system: pending.current })
  }, [])
  return <>
    <Personalization />
    <h3>Instructions</h3>
    <div className="pref-tools">
      <select aria-label="Personality" value={Object.keys(options).find(k => options[k] === system) ?? ''}
        onChange={e => { setDraft(null); updateChat({ system: options[e.target.value] }); setNotice('') }}>
        <option value="" disabled>Choose a preset</option>
        {Object.keys(options).map(k => <option key={k}>{k}</option>)}
      </select>
      <Button variant="outline" size="sm" disabled={!system.trim() || system.length > 8000} onClick={() => { setAdding(true); setNotice('') }}>Save preset</Button>
    </div>
    {adding && <form className="pref-tools" onSubmit={e => {
      e.preventDefault()
      if (!name.trim() || name.trim() in options || !system.trim() || system.length > 8000) return
      saveDesk({ prompts: { ...prompts, [name.trim()]: system } })
      setNotice('Preset saved.'); setAdding(false); setName('')
    }}>
      <Input autoFocus aria-label="Preset name" maxLength={32} placeholder="Preset name" value={name} onChange={e => setName(e.target.value)} />
      <Button size="sm" disabled={!name.trim() || name.trim() in options || !system.trim() || system.length > 8000}>Save</Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button>
      {name.trim() in options && <p role="alert">Choose a different preset name.</p>}
    </form>}
    <Textarea aria-label="System prompt" rows={4} maxLength={100000} value={system}
      placeholder="For example, give a short answer first, then explain the details."
      onChange={e => { setDraft(e.target.value); setNotice('') }} onBlur={savePrompt} />
    <p className="pref-help" role="status">{notice || (system.length > 8000 ? 'Presets can contain up to 8,000 characters.' : 'These instructions apply to all chats. Leave blank to use the default behavior.')}</p>
    <h3>Conversations</h3>
    <Toggle title="Auto-generate chat titles" hint="Name a new chat from its first message." value={settings.autoTitle} change={autoTitle => updateChat({ autoTitle })} />
    <Toggle title="Show performance stats" hint="Show token counts and generation speed." value={settings.showPerf} change={showPerf => updateChat({ showPerf })} />
    <h3>Response limits</h3>
    <NumberSetting field="ctx" title="Context window" hint="512 to 8,192 tokens, including the reply." min={512} max={8192} />
    <NumberSetting field="predict" title="Max output tokens" hint="Use −1 for no extra limit, up to the available context." min={-1} max={8192} />
    <NumberSetting field="temp" title="Temperature" hint="Lower values give more predictable answers. Range 0 to 2." min={0} max={2} />
    <Button className="mt-5" variant="outline" onClick={() => {
      updateChat({ ...DEFAULTS, sidebarCollapsed: settings.sidebarCollapsed })
      setDraft(null); setAdding(false); setNotice('Chat defaults restored.')
    }}>Reset chat defaults</Button>
  </>
}

function NumberSetting({ field, title, hint, min, max }: {
  field: 'ctx' | 'predict' | 'temp'; title: string; hint: string; min: number; max: number
}) {
  const value = useStore(s => s.settings[field])
  const [edit, setEdit] = useState<string | null>(null)
  const n = Number(edit)
  const invalid = edit !== null && (edit === '' || n < min || n > max || !Number.isFinite(n) || (field !== 'temp' && !Number.isInteger(n)))
  return <Row title={title} hint={hint}>
    <div className="pref-number">
      <Input type="number" min={min} max={max} step={field === 'temp' ? 0.05 : 1}
        aria-label={title} aria-invalid={invalid} value={edit ?? value}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
        onChange={e => setEdit(e.target.value)} onBlur={() => {
          if (edit !== null && !invalid && value !== n) updateChat({ [field]: n })
          setEdit(null)
        }} />
      {invalid && <p role="alert">Use {min} to {max}.</p>}
    </div>
  </Row>
}

function Engine() {
  const selectedModel = useStore(s => s.selectedModel)
  const { mode, idle } = useDesk()
  const [pendingMode, setMode] = useState<string>()
  const [pendingIdle, setIdle] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const config = { mode: pendingMode ?? mode, idle: pendingIdle ?? idle }
  async function run(action: 'apply' | 'verify') {
    if (!window.yuri) { setStatus('Open X1 Chat for Windows to use this control.'); return }
    if (!document.hasFocus()) { setStatus('Bring X1 Chat to the front and try again.'); return }
    setBusy(true)
    try {
      if (action === 'verify') {
        setStatus('Checking the selected model…')
        setStatus(await window.yuri.verify() ? 'The selected model passed verification.' : 'The selected model failed verification. Switch models and retry.')
      } else {
        setStatus('Applying settings…')
        if (!await window.yuri.performance(config)) throw Error()
        saveDesk(config)
        setStatus('Restart X1 Chat to use these settings.')
      }
    } catch { setStatus('Couldn’t complete this request. Try again in X1 Chat for Windows.') }
    finally { setBusy(false) }
  }
  return <>
    <h3>Performance</h3>
    <Row title="CPU mode" hint="Choose a balance between speed and processor use." wide>
      <select aria-label="CPU mode" disabled={busy} value={config.mode} onChange={e => { setMode(e.target.value); setStatus('') }}>
        {['Quiet', 'Balanced', 'Fast'].map(v => <option key={v}>{v}</option>)}
      </select>
    </Row>
    <Row title="Idle memory release" hint="Free memory when X1 is idle. Your next reply may take longer." wide>
      <select aria-label="Idle memory release" disabled={busy} value={config.idle} onChange={e => { setIdle(+e.target.value); setStatus('') }}>
        <option value={1}>Auto · 2 or 10 minutes based on available RAM at startup</option>
        {[0, 5, 15, 30].map(v => <option value={v} key={v}>{v ? 'After ' + v + ' minutes' : 'Keep in memory'}</option>)}
      </select>
    </Row>
    <div className="pref-tools mt-4">
      <Button disabled={busy} onClick={() => run('apply')}>Apply changes</Button>
      <p>Requires an app restart.</p>
    </div>
    <h3>Model files</h3>
    <Row title={selectedModel || 'Qwen3.5-0.8B'} hint="Check the selected model files against their published hashes." wide>
      <Button variant="outline" disabled={busy} onClick={() => run('verify')}>Verify models</Button>
    </Row>
    <p role="status" className="pref-help">{status}</p>
  </>
}

function YuriSettings() {
  const tone=useLook(s=>s.speech)
  useEffect(()=>{
    const sync=()=>window.dispatchEvent(new Event('x1-yuri-settings'))
    sync()
    return ()=>{queueMicrotask(sync)}
  },[])
  const [language,setLanguage]=useState('en')
  const [phrase,setPhrase]=useState(useDesk.getState().wakePhrase)
  const [progress,setProgress]=useState<number|null>(null)
  useEffect(()=>{
    if(!window.yuri?.language)return
    void window.yuri.language().then(r=>setLanguage(r.language)).catch(()=>{})
    return window.yuri.onVoiceDownload(setProgress)
  },[])
  const { voice, speed, chime, barge, device, followWake, followSeconds } = useDesk()
  const [devices, setDevices] = useState<string[]>([])
  const [dictation,setDictation]=useState(false)
  const [voices, setVoices] = useState<string[]>([])
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    void window.yuri?.globalDictation?.().then(r=>{if(active){setDictation(r.enabled);if(r.error)setNotice(r.error)}}).catch(()=>{})
    if (!window.yuri) setNotice('Open the Windows app to see installed microphones and voices.')
    else void window.yuri.devices().then(data => {
      if (active) { setDevices(data.devices); setVoices(data.voices) }
    }).catch(() => { if (active) setNotice('Windows voice information is unavailable.') })
    return () => { active = false }
  }, [])
  return <>
    <div id="yuri-settings"/>
    <h3>Napolean</h3>
    <Row title="PC tasks" hint="Manage file searches, app launches and web searches. Type /napolean at the start of a message or speak to Yuri.">
      <Button variant="outline" onClick={()=>window.dispatchEvent(new Event('x1-napolean'))}>Manage access</Button>
    </Row>
    <h3>Speech</h3>
    <Row title="Speaking style" hint="Tone for ordinary voice answers. Task instructions stay unchanged." wide>
      <select aria-label="Speaking style" value={tone} onChange={e=>setLook({speech:e.target.value})}>{['Balanced','Warm','Direct'].map(v=><option key={v}>{v}</option>)}</select>
    </Row>
    <Row title="System-wide dictation" hint="With X1 running, place the cursor in a supported Windows text field. Press Ctrl+Alt+D, speak, then press it again to insert. Ctrl+Alt+Y discards the preview. Password fields and terminals are excluded." wide>
      <label className="flex items-center gap-2"><input type="checkbox" checked={dictation} onChange={async e=>{
        if(!window.yuri?.globalDictation)return setNotice('Dictation needs the updated Windows app.')
        try{
          const r=await window.yuri.globalDictation(e.target.checked)
          setDictation(r.enabled);setNotice(r.error||(r.enabled?'Dictation shortcut enabled.':'Dictation shortcut off.'))
        }catch{setNotice('Could not update dictation.')}
      }}/>Enable Ctrl+Alt+D</label>
    </Row>
    <Row title="Wake phrase" hint="Use two English words, such as Hey Yuri. Restart wake listening after changing it." wide>
      <div className="flex items-center gap-2"><input className="min-w-0 rounded-lg border bg-transparent px-3 py-2" aria-label="Wake phrase" value={phrase} maxLength={25} onChange={e=>setPhrase(e.target.value)}/>
        <Button size="sm" disabled={!/^[a-z]{2,12} [a-z]{2,12}$/i.test(phrase)||/^stop /i.test(phrase)} onClick={()=>{saveDesk({wakePhrase:phrase});setNotice('Wake phrase saved.')}}>Save phrase</Button>
      </div>
    </Row>
    <Row title="Voice input" hint="Hindi and Hinglish use a 57 MiB offline speech pack. Review each transcript before running it. Wake words and stop commands stay in English." wide>
      <select aria-label="Voice input" value={language} disabled={progress!==null} onChange={async e=>{
        const value=e.target.value
        if(!window.yuri?.language)return setNotice('Voice input needs the Windows app.')
        setProgress(0)
        try{
          const r=await window.yuri.language(value)
          setLanguage(r.language);setNotice(r.error||'Voice input saved.')
        }catch{setNotice('Could not change voice input.')}
        finally{setProgress(null)}
      }}>
        <option value="en">English · Windows</option>
        <option value="hi">हिन्दी · Download pack</option>
        <option value="mixed">Hinglish · Download pack</option>
      </select>
    </Row>
    {progress!==null&&<p role="status">Preparing speech pack · {progress}%</p>}
    <Row title="Reply voice" hint="Preview voices in Voice & microphone above." wide>
      <select aria-label="Reply voice" value={voice} onChange={e => saveDesk({ voice: e.target.value })}>
        {Array.from(new Set(['Yuri', 'Heart', 'Bella', ...voices, voice])).map(v => <option key={v} value={v}>{v === 'Yuri' ? 'Yuri · Film voice' : v}</option>)}
      </select>
    </Row>
    <Row title="Speaking speed" hint="Adjust the pace of spoken replies." wide>
      <label className="pref-slider"><input aria-label="Speaking speed" type="range" min=".75" max="1.35" step=".05" value={speed} onChange={e => saveDesk({ speed: +e.target.value }, 120)} /><span>{speed}×</span></label>
    </Row>
    <h3>Listening</h3>
    <Row title="Microphone" hint="Choosing an input does not start listening." wide>
      <select aria-label="Microphone" value={device} onChange={e => saveDesk({ device: e.target.value })}>
        <option value="">Windows default</option>
        {Array.from(new Set([...devices, device])).filter(Boolean).map(v => <option key={v}>{v}</option>)}
      </select>
    </Row>
    <Row title="Input level" hint="Wait for Listening before speaking. Only the peak level is measured." wide>
      <MicTest key={device}/>
    </Row>
    <Row title="Yuri Live" hint="Use your wake phrase, say Wait to interrupt a reply, then follow up locally. Use headphones to reduce echo." wide>
      <Button size="sm" variant="outline" onClick={()=>saveDesk({barge:true,followWake:true})}>Enable interruptions and follow-ups</Button>
      {followWake && <select className="rounded-md border bg-background p-2" aria-label="Follow-up window" value={followSeconds} onChange={e=>saveDesk({followSeconds:Number(e.target.value)})}>
        {[5,9,20,45].map(n=><option key={n} value={n}>{n} seconds</option>)}
      </select>}
    </Row>
    <Toggle title="Wake sound" hint="Play a chime after the wake phrase." value={chime} change={chime => saveDesk({ chime })} />
    <Toggle title="Listen for a follow-up" hint="After a wake-mode question, listen for follow-ups without repeating the wake phrase. Follow-ups only go to local chat." value={followWake} change={followWake=>saveDesk({followWake})} />
    <Toggle title="Interrupt with “Wait”" hint="Listen for “Wait” during live replies. Use headphones to avoid feedback." value={barge} change={barge => saveDesk({ barge })} />
    <p className="pref-help" role="status">{notice}</p>
  </>
}

function Privacy() {
  const [enabled,set]=useState<boolean>()
  const [busy,wait]=useState(false)
  const [error,fail]=useState(false)
  useEffect(()=>{window.x1Metrics?.consent().then(set).catch(()=>fail(true))},[])
  async function change(value:boolean){
    wait(true)
    try {
      const saved=await window.x1Metrics?.consent(value)
      set(saved)
      fail(saved!==value)
    } catch { fail(true) } finally {wait(false)}
  }
  return <>
    <h3>Optional analytics</h3>
    <Row title="Share usage statistics" hint="Off by default. Helps the developer count active installations, measure reliability and improve Yuri.">
      <Switch aria-label="Share usage statistics" checked={!!enabled} disabled={busy||enabled===undefined} onCheckedChange={change}/>
    </Row>
    {error && <p role="alert">Could not save or read this choice. Check storage and try again.</p>}
    <p className="pref-help">When enabled, X1 sends a random installation ID, platform, version, startup time and daily activity to X1 Chat and Supabase. Reports include which built-in models you used, API or other model usage, Yuri use, crashes and update results.</p>
    <p className="pref-help">No chat content, files, API keys, recordings or hardware identifiers. A daily network hash limits abuse. Daily summaries expire after 90 days and inactive IDs after 365 days. Turning this off stops reporting and removes the local ID.</p>
  </>
}

function Updates() {
  const generating=useStore(s=>s.generating)
  const [track,change]=useState<'beta'|'stable'>()
  const [feedback,inform]=useState('')
  const [busy,wait]=useState(false)
  useEffect(()=>{void window.x1Updater?.channel?.().then(change).catch(()=>inform('Channel settings unavailable.'))},[])
  async function select(next:'stable'|'beta'){
    wait(true)
    try{
      const saved=await window.x1Updater?.channel?.(next)
      change(saved)
      inform(saved===next?'Preference saved. Checking for updates…':'Finish the current update before switching channels.')
    }catch{inform('Could not save your preference. Please try again.')}
    finally{wait(false)}
  }
  return <>
    <h3>Windows updates</h3>
    {track&&<Row title="Release channel" hint={track==='stable'?'Wait for the next stable release. Your current version stays installed.':'Early access to beta releases and stable updates.'}>
      <select aria-label="Release channel" className="rounded-lg border bg-background px-3 py-2 text-sm" value={track} disabled={busy}
        onChange={e=>void select(e.target.value==='stable'?'stable':'beta')}>
        <option value="stable">Stable</option><option value="beta">Beta</option>
      </select>
    </Row>}
    {track&&<Row title="Previous version" hint="Requires a cached, verified installer from the last update. Back up chats first. Builds before Beta 28 may update again automatically." wide>
      <Button variant="outline" disabled={busy||generating} onClick={async()=>{
        wait(true)
        try{inform(await window.x1Updater?.rollback?.()||'Unavailable.')}catch{inform('Restore failed.')}finally{wait(false)}
      }}>Check for recovery</Button>
    </Row>}
    {feedback&&<p role="status" className="pref-help">{feedback}</p>}
    <Row title="X1 Chat" hint={'Version ' + metadata.version} wide><UpdateButton standalone /></Row>
    <Row title="What’s new" hint="Read the changes in recent versions." wide>
      <Button variant="outline" onClick={() => window.dispatchEvent(new Event('x1-changelog'))}>View changelog</Button>
    </Row>
    <p className="pref-help">X1 checks GitHub every 30 minutes while running. Updates reuse the local model and install when you quit or choose Restart to update.</p>
  </>
}

export function SettingsPage({ onBack, start='Appearance' }: { onBack: () => void; start?:typeof pages[number]['title'] }) {
  const [index, select] = useState(() => pages.findIndex(page => page.title === start))
  const [term,search]=useState('')
  const keys=['theme font display accent name size motion contrast density background schedule oled midnight light dark','memory instructions tokens response limits privacy suggestions online search personalization','gpu storage cpu speed model performance verification hardware','microphone speech voice napolean listening permissions dictation','mcp plugins permissions approvals discord notion','version install changelog beta stable release','library cmd terminal prompts','cloud keys provider groq openai claude','analytics metrics usage']
  const results=pages.map((p,i)=>({...p,i})).filter(p=>(p.title+' '+p.detail+' '+keys[p.i]).toLowerCase().includes(term.toLowerCase().trim()))
  const page = pages[index]
  const content = useRef<HTMLElement>(null)
  useEffect(() => {
    content.current?.scrollTo(0, 0)
    content.current?.querySelector('h2')?.focus({ preventScroll: true })
  }, [index])
  return <div className="prefs">
    <div className="pref-rail">
      <button className="pref-back" type="button" onClick={onBack}><ArrowLeft size={17} /> Back to chat</button>
      <h1>Settings</h1>
      <input className="ref-search" type="search" aria-label="Search settings" placeholder="Search settings" value={term} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&results.length){select(results[0].i); search('')}}}/>
      {!results.length&&<p role="status">No matching sections</p>}
      <nav aria-label="Settings">
        {results.map(({ title, icon: Icon, i }) =>
          <button key={title} type="button" aria-current={i === index ? 'page' : undefined}
            onClick={() => {select(i);search('')}}><Icon size={17} />{title}</button>)}
      </nav>
      <div className="pref-brand"><X1Mark /> X1 Chat <span>v{metadata.version}</span></div>
    </div>
    <main ref={content} aria-labelledby="settings-heading">
      <div className="pref-panel">
        <h2 id="settings-heading" tabIndex={-1}>{page.title}</h2>
        <p>{page.detail}</p>
        {index === 0 && <Appearance />}
        {index === 1 && <Chat />}
        {index === 2 && <Engine />}
        {index === 3 && <YuriSettings />}
        {index === 4 && <Connections />}
        {index === 5 && <Updates />}
        {index === 6 && <Skills/>}
        {index === 7 && <ApiModels/>}
        {index === 8 && <Privacy/>}
      </div>
    </main>
  </div>
}
