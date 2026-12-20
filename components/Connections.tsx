'use client'

import { useEffect, useState } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'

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
  const selected = tools.find(t => t.name === tool)
  const mcp = kind === 'mcp'
  const desktop = typeof window !== 'undefined' && !!window.yuri?.connections

  useEffect(() => {
    let alive = true
    if (window.yuri?.connections) void window.yuri.connections({ op: 'list' }).then(r => {
      if (alive) { setItems(r.items || []); setStatus(r.error || '') }
    }).catch(() => { if (alive) setStatus('Cannot read settings on this PC.') })
    return () => { alive = false }
  }, [])

  function resetTools() { setTools([]); setTool(''); setField('') }
  function edit(service = '') {
    setActive(service); setStatus(''); setKind(service === 'Chrome' ? 'mcp' : 'direct')
    setToken(''); setClientId(''); setSecret(''); setUrl(''); resetTools()
  }
  async function submit(op: string, service: string) {
    if (busy || !window.yuri) return
    setBusy(true); setStatus('')
    try {
      if(op==='signin')setStatus('Complete sign-in in your browser. This expires after three minutes.')
      const result = await window.yuri.connections({ op, service, kind, token:op==='signin'?secret:token, url, tool, field, clientId })
      if (result.error) { setStatus(result.error); return }
      if (result.tools) {
        setTools(result.tools)
        setStatus(result.tools.length ? 'Choose a tool and the text field it should receive.' : 'No tools found.')
      }
      if (result.items) {
        setItems(result.items); edit()
        setStatus(op === 'remove' ? 'Connection removed from this PC.' : 'Saved on this PC. Credentials are checked when you run a request.')
      }
    } catch { setStatus('Could not reach X1 Chat for Windows.') }
    finally { setBusy(false) }
  }

  return <>
    <h3>Built-in browser actions</h3>
    <p>Use Chrome, Brave or Firefox without a key. Try “Open Brave and search Amazon” or “Open Amazon and find a jacket in Chrome”. You choose products and complete checkout.</p>
    <h3>Connected tools</h3>
    <p>Use a service credential or a trusted MCP server. Credentials are encrypted on this Windows account. Only enter them here. Tool results in saved chats stay in chat history.</p>
    {!desktop && <p role="status" className="pref-help">Open the Windows desktop app to manage connections.</p>}
    {providers.map(([id, name, credential, example]) => {
      const item = items.find(i => i.service === id)
      const expanded = active === id
      return <div key={id}>
        <div className="pref-row pref-wide">
          <div className="min-w-0 break-words">
            <strong>{name}</strong>
            <p>{item ? item.host + (item.tool ? ' · ' + item.tool : ' · Credential saved') : credential ? 'Direct API or MCP' : 'Optional MCP server'}</p>
            {item && <p>Try “{item.tool ? 'Use ' + id + ' MCP to …' : example}”</p>}
          </div>
          <Button variant="outline" disabled={!desktop || busy} aria-expanded={expanded}
            aria-label={(expanded ? 'Close ' : item ? 'Manage ' : 'Connect ') + name}
            onClick={() => edit(expanded ? '' : id)}>{expanded ? 'Close' : item ? 'Manage' : 'Connect'}</Button>
        </div>
        {expanded && <fieldset disabled={busy} className="connection-form">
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
            <p>Streamable HTTP over HTTPS or a local loopback address. Choose a tool with one text input. OAuth sign-in and command-line servers need a separate compatible bridge.</p>
            <label>Server address<Input autoComplete="off" type="url" value={url} placeholder="https://example.org/mcp"
              onChange={e => { setUrl(e.target.value.trim()); resetTools() }} /></label>
          </>}
          <label>{mcp ? 'Bearer token (optional)' : credential}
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
              setField(t?.required[0] || t?.fields[0] || '')
            }}>
              <option value="">Select a tool</option>
              {tools.map(t => <option key={t.name} value={t.name} disabled={!t.fields.length || t.required.length > 1}>{t.name}</option>)}
            </select></label>
            {selected && <label>Text field<select value={field} onChange={e => setField(e.target.value)}>
              {selected.fields.map(key => <option key={key} disabled={!!selected.required.length && !selected.required.includes(key)}>{key}</option>)}
            </select></label>}
          </>}
          <p>Example · {mcp ? 'Use ' + id + ' MCP to ' + (id === 'Chrome' ? 'https://example.org' : 'weekly notes') : example}</p>
          <div className="pref-tools">
            {mcp && <Button variant="outline" disabled={!url} onClick={() => submit('discover', id)}>List tools</Button>}
            <Button disabled={mcp ? !field || !tool : !token} onClick={() => submit('save', id)}>Save connection</Button>
            {item && <Button variant="ghost" onClick={() => submit('remove', id)}>Disconnect</Button>}
          </div>
          <p role="status">{busy ? status||'Working…' : status}</p>
        </fieldset>}
      </div>
    })}
    {!active && <p role="status" className="pref-help">{status}</p>}
  </>
}
