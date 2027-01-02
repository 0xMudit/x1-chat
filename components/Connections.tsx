'use client'

import { useEffect, useState } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Switch } from './ui/switch'
import { Plus } from 'lucide-react'
import {pluginName} from '@/lib/commands'
import presets from '@/desktop/plugins.json'

const providers = [
  ['Google', 'Google Drive', 'Drive access token', 'Search Google Drive for launch plan'],
  ['Brave', 'Brave Search', 'Brave Search API key', 'Brave search for urbanization'],
  ['Chrome', 'Chrome', '', 'Use Chrome MCP to https://example.org'],
  ['Notion', 'Notion', 'Notion integration token', 'Search Notion for weekly notes'],
  ['Discord', 'Discord', 'Incoming webhook URL', 'Send to Discord: The draft is ready'],
] as const

type Result = Awaited<ReturnType<NonNullable<Window['yuri']>['connections']>>
export function Connections() {
  const [items, setItems] = useState<NonNullable<Result['items']>>([])
  const [active, setActive] = useState('')
  const [custom,setCustom]=useState('')
  const adding=active===':new'
  const validName=/^[a-z][\w-]{0,31}$/i.test(custom)&& !Object.hasOwn(Object.prototype,custom) &&
    ![...providers.map(([id])=>id),...items.map(p=>p.service)].some(name=>name.toLowerCase()===custom.toLowerCase())
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [kind, setKind] = useState('direct')
  const [token, setToken] = useState('')
  const [clientId,setClientId]=useState('')
  const [secret,setSecret]=useState('')
  const [url, setUrl] = useState('')
  const [tools, setTools] = useState<NonNullable<Result['tools']>>([])
  const [tool, setTool] = useState('')
  const [field, setField] = useState('')
  const [fixed, setFixed] = useState<Record<string,string>>({})
  const selected = tools.find(t => t.name === tool)
  const remaining = selected?.required.filter(k => k !== field) ?? []
  const [term,search]=useState('')
  const available = presets.filter(p => !items.some(item => item.service.toLowerCase() === p.service.toLowerCase()))
  const preset = presets.find(p => p.url === url)
  const mcp = kind === 'mcp'
  const desktop = typeof window !== 'undefined' && !!window.yuri?.connections

  useEffect(() => {
    let alive = true
    if (window.yuri?.connections) void window.yuri.connections({ op: 'list' }).then(r => {
      if (alive) { setItems(r.items || []); setStatus(r.error || '') }
    }).catch(() => { if (alive) setStatus('Cannot read settings on this PC.') })
    return () => { alive = false }
  }, [])

  function resetTools() { setTools([]); setTool(''); setField(''); setFixed({}) }
  function edit(service = '') {
    setActive(service); setStatus(''); setCustom('')
    setKind(providers.some(([id,,credential])=>id===service && credential) ? 'direct' : 'mcp')
    const item=items.find(row=>row.service===service)
    const known=presets.find(p=>p.service===service && new URL(p.url).host===item?.host)
    setToken(''); setClientId(''); setSecret(''); setUrl(known?.url ?? ''); resetTools()
  }
  async function submit(op: string, service: string, enabled?:boolean) {
    if (busy || !window.yuri) return
    if(service===':new'){
      if(!validName)return setStatus('Choose a unique plugin name.')
      service=custom
    }
    setBusy(true); setStatus('')
    try {
      if(op==='signin')setStatus('Complete sign-in in your browser. This expires after three minutes.')
      const result = await window.yuri.connections(
        op==='toggle' ? {op, service, enabled} :
        op==='preset'||op==='remove'||op==='revoke' ? {op, service} :
        { op, service, kind, token:op==='signin'?secret:token, url, tool, field, clientId, fixed:op==='save'?fixed:undefined })
      if (result.error) { setStatus(result.error); return }
      if (result.tools) {
        resetTools()
        setTools(result.tools)
        setStatus(result.tools.length ? 'Choose a tool and the text field it should receive.' : 'No tools found.')
      }
      if (result.items) {
        setItems(result.items)
        window.dispatchEvent(new Event('x1-plugins-changed'))
        if(op!=='toggle')edit()
        setStatus(op==='revoke'?'Approval cleared. The next request will ask again.':op === 'remove' ? 'Connection removed from this PC.' : op==='toggle'?'/'+pluginName(service)+(enabled?' enabled.':' disabled.'):'Saved. Type /'+pluginName(service)+' in chat to use it.')
      }
    } catch { setStatus('Could not reach X1 Chat for Windows.') }
    finally { setBusy(false) }
  }

  return <>
    <h3>Built-in browser actions</h3>
    <p>Use Chrome, Brave or Firefox without a key. Try “Open Brave and search Amazon” or “Open Amazon and find a jacket in Chrome”. You choose products and complete checkout.</p>
    <div className="mt-6 flex flex-wrap items-baseline justify-between gap-2">
      <h3>Plugins</h3>
      <Button variant="outline" disabled={!desktop||busy} onClick={()=>edit(adding?'':':new')}><Plus size={15}/>Add MCP plugin</Button>
    </div>
    <p>Start a message with / to choose a plugin. You can remember approval for supported lookups in saved chats. Other tools and temporary chats always ask.</p>
    <p>Use a service credential or a trusted MCP server. Credentials are encrypted on this Windows account. Only enter them here. Tool results in saved chats stay in chat history.</p>
    {!desktop && <p role="status" className="pref-help">Open the Windows desktop app to manage connections.</p>}
    {!active && <p role="status" className="pref-help">{busy?'Checking the plugin…':status}</p>}
    {available.some(p=>p.tool)&&<input type="search" className="ref-search" aria-label="Search plugin catalog" placeholder="Search available plugins" value={term} onChange={e=>search(e.target.value)}/>}
    {term&&!available.some(p=>p.tool&&p.name.toLowerCase().includes(term.toLowerCase()))&&<span role="status">No matching plugins</span>}
    {available.some(p=>p.tool) && <div className="my-4 grid gap-2" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(100%, 190px),1fr))'}}>
      {available.filter(p=>p.tool&&p.name.toLowerCase().includes(term.toLowerCase())).map(p=><div key={p.service} className="flex min-w-0 flex-col gap-2 rounded-xl border p-3">
        <strong>{p.name}</strong>
        <p className="flex-1">{p.hint} · No key needed</p>
        <Button variant="outline" disabled={!desktop||busy||!!active} onClick={()=>submit('preset',p.service)}>Enable /{pluginName(p.service)}</Button>
      </div>)}
    </div>}
    {available.some(p=>!p.tool) && <div className="connection-form">
      <label>Connect with an access token
        <select disabled={!desktop||busy} value={adding && preset && !preset.tool?preset.service:''}
          onChange={e=>{
            const p=available.find(row=>row.service===e.target.value)
            if(!p)return edit()
            edit(':new'); setCustom(p.service); setUrl(p.url)
          }}>
          <option value="">Choose an app…</option>
          {available.filter(p=>!p.tool).map(p=><option key={p.service} value={p.service}>{p.name}</option>)}
        </select>
      </label>
    </div>}
    {[
      ...(adding?[[":new","New MCP plugin","",""]]:[]),
      ...items.filter(item=>!providers.some(([id])=>id===item.service)).map(item=>[item.service,item.service,"",""]),
      ...providers
    ].map(([id, name, credential, example]) => {
      const item = items.find(i => i.service === id)
      const expanded = active === id
      return <div key={id}>
        <div className="pref-row pref-wide">
          <div className="min-w-0 break-words [overflow-wrap:anywhere]">
            <strong>{presets.find(p=>p.service===id && new URL(p.url).host===item?.host)?.name ?? name}</strong>
            <p>{item ? item.host + (item.tool ? ' · ' + item.tool : ' · Credential saved') : credential ? 'Direct API or MCP' : 'Optional MCP server'}</p>
            {item && <p>/{pluginName(id)} · {item.enabled===false?'Disabled':'Enabled'}</p>}
            {item?.autoRead && <div className="flex flex-wrap items-center gap-2 text-sm">Lookups allowed on this PC
              <Button variant="outline" size="sm" disabled={busy} onClick={()=>submit('revoke',id)}>Ask every time</Button>
            </div>}
          </div>
          <div className="flex items-center gap-3">
          {item && <Switch aria-label={'Enable '+name} checked={item.enabled!==false} disabled={busy}
            onCheckedChange={value=>submit('toggle',id,value)} />}
          <Button variant="outline" disabled={!desktop || busy} aria-expanded={expanded}
            aria-label={(expanded ? 'Close ' : item ? 'Manage ' : 'Connect ') + name}
            onClick={() => edit(expanded ? '' : id)}>{expanded ? 'Close' : item ? 'Manage' : 'Connect'}</Button>
          </div>
        </div>
        {expanded && <fieldset disabled={busy} className="connection-form">
          {id===':new'&&<>
            <label>Plugin name<Input autoFocus autoComplete="off" value={custom} maxLength={32} placeholder="Linear"
              onChange={e=>setCustom(e.target.value.trim())}/></label>
            <p>{custom&&!validName?'Choose a unique name starting with a letter. Use only letters, numbers, _ or -.':'Use /'+pluginName(custom||'Linear')+' in chat.'}</p>
          </>}
          {id==='Notion'&&<Button variant="outline" onClick={()=>submit('signin',id)}>Sign in with Notion</Button>}
          {id==='Google'&&<details>
            <summary className="cursor-pointer">Sign in with a Google desktop OAuth client</summary>
            <label>Desktop client ID<Input autoComplete="off" value={clientId} onChange={e=>setClientId(e.target.value.trim())}/></label>
            <label>Desktop client secret<Input autoComplete="off" type="password" value={secret} onChange={e=>setSecret(e.target.value.trim())}/></label>
            <Button disabled={!clientId} variant="outline" onClick={()=>submit('signin',id)}>Sign in with Google</Button>
          </details>}
          {credential && <label>Connection type
            <select value={kind} onChange={e => { setKind(e.target.value); setToken(''); resetTools(); setStatus('') }}>
              <option value="direct">Direct API</option><option value="mcp">MCP server</option>
            </select></label>}
          {mcp && <>
            <p>Use a trusted Streamable HTTP server over HTTPS or localhost. Choose which text field receives your message. Other required text fields are saved with this plugin.</p>
            <label>Server address<Input autoComplete="off" type="url" value={url} placeholder="https://example.org/mcp"
              onChange={e => { setUrl(e.target.value.trim()); setToken(''); resetTools() }} /></label>
          </>}
          <label>{mcp ? (preset && !preset.tool ? preset.hint : 'Bearer token (optional)') : credential}
            <Input type="password" autoComplete="off" value={token} maxLength={5000}
              onChange={e => { setToken(e.target.value.trim()); resetTools() }} />
          </label>
          {!mcp && <p>{id === 'Discord' ? 'Messages go to the channel linked to this webhook. Mentions are disabled.' :
            id === 'Google' ? 'Use a Drive metadata access token. Replace it here when it expires.' :
            id === 'Notion' ? 'Share only the pages you want to search with the integration.' : 'Search requests may count toward your API quota.'}</p>}
          {mcp && tools.length > 0 && <>
            <label>Tool<select value={tool} onChange={e => {
              setTool(e.target.value)
              const t = tools.find(v => v.name === e.target.value)
              setFixed({})
              setField(t?.fields.find(k=>/^(question|query|text|prompt)$/i.test(k)) || t?.required[0] || t?.fields[0] || '')
            }}>
              <option value="">Select a tool</option>
              {tools.map(t => <option key={t.name} value={t.name} disabled={!t.fields.length || t.required.length > 13 || t.required.some(k=>!t.fields.includes(k))}>{t.name}</option>)}
            </select></label>
            {selected && <label>Text field<select value={field} onChange={e => {setField(e.target.value);setFixed({})}}>
              {selected.fields.map(key => <option key={key}>{key}</option>)}
            </select></label>}
            {remaining.map(k=><label key={k}>Saved value for {k}
              <Input autoComplete="off" maxLength={300} value={fixed[k]??''}
                onChange={e=>setFixed({...fixed,[k]:e.target.value})}/>
            </label>)}
          </>}
          <p>Example · {mcp ? '/' + pluginName(adding?custom||'Linear':id) + ' ' + (id === 'Chrome' ? 'https://example.org' : 'weekly notes') : example}</p>
          <div className="pref-tools">
            {mcp && <Button variant="outline" disabled={!url||(adding&&!validName)||!!(preset&&!preset.tool&&!token)} onClick={() => submit('discover', id)}>List tools</Button>}
            <Button disabled={mcp ? !field || !tool || (adding&&!validName) || remaining.length>12 || remaining.some(k=>!fixed[k]?.trim()) : !token} onClick={() => submit('save', id)}>Save connection</Button>
            {item && <Button variant="ghost" onClick={() => submit('remove', id)}>Disconnect</Button>}
          </div>
          <p role="status">{busy ? status||'Working…' : status}</p>
        </fieldset>}
      </div>
    })}
  </>
}
