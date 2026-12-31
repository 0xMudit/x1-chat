'use client'
import './api-models.css'
import {useEffect,useRef,useState} from 'react'
import {Check, Cloud, Cpu, KeyRound, Search} from 'lucide-react'
import {selectApi,useApi,type ApiInput} from '@/lib/api-models'
import presets from '@/desktop/api-providers.json'
import {endpoint,suggestedProvider} from '@/desktop/api-endpoints.cjs'
import {Button} from './ui/button'
import {Input} from './ui/input'

export function ApiModels({onChoose}:{onChoose?:()=>void}={}){
  const {items,selected}=useApi()
  const [provider,choose]=useState('')
  const [model,setModel]=useState('')
  const [url,setUrl]=useState('')
  const [format,setFormat]=useState('chat')
  const [auth,setAuth]=useState('bearer')
  const [key,setKey]=useState('')
  const [busy,working]=useState(false)
  const [remember,rememberKey]=useState(false)
  const [stream,setStream]=useState(true)
  const [manual,enterManually]=useState(false)
  const [note,status]=useState('')
  const [error,fail]=useState('')
  const [results,show]=useState<{id:string;models:string[]}>()
  const [query,filter]=useState('')
  const lookup=useRef<string>()
  const alive=useRef(false)
  const suggested=suggestedProvider(key.trim())
  const current=provider||suggested
  const custom=current==='Compatible'
  const input={provider:current,url:url.trim(),format,auth,remember,stream}
  let target: ReturnType<typeof endpoint> | undefined
  try{target=endpoint(input)}catch{ /* The user may still be typing a URL. */ }
  const direct=manual||!!(target&&!target.listUrl)
  const matches=results?.models.filter(id=>id.toLowerCase().includes(query.toLowerCase().trim()))||[]

  useEffect(()=>{
    alive.current=true
    const api=window.yuri
    if(api?.apiModels)void api.apiModels({op:'list'}).then(r=>{
      if(alive.current&&r?.error)fail(r.error)
      if(alive.current&&r?.items)useApi.setState({items:r.items})
    }).catch(()=>{})
    return ()=>{
      alive.current=false
      if(lookup.current)void api?.apiModels({op:'discard',id:lookup.current}).catch(()=>{})
    }
  },[])

  function reset(){
    if(lookup.current)void window.yuri?.apiModels({op:'discard',id:lookup.current}).catch(()=>{})
    lookup.current=undefined
    rememberKey(false);setStream(true);setKey('');setModel('');setUrl('');choose('');show(undefined)
    enterManually(false);filter('');setFormat('chat');setAuth('bearer');fail('');status('')
  }
  async function change(arg:ApiInput){
    if(busy)return
    const api=window.yuri
    if(!api?.apiModels)return fail('Open the updated Windows app to add an API model.')
    working(true);status('');fail('')
    try{
      const r=await api.apiModels(arg)
      if(r.id&&r.models){
        if(!alive.current){await api.apiModels({op:'discard',id:r.id});return}
        lookup.current=r.id
        choose(current);setKey('')
        show({id:r.id,models:r.models})
        return
      }
      if(!r.items)return fail(r.error||'Unable to change API models.')
      if(arg.op==='remove'&&selected?.id===arg.id)selectApi()
      useApi.setState({items:r.items})
      if(arg.op==='add'||arg.op==='select'){
        const added=r.items.at(-1)
        lookup.current=undefined
        reset()
        if(added){selectApi(added);onChoose?.();status(added.model+' is active. Return to chat to use it.')}
      }
    }catch{fail('Could not change the connection.')}
    finally{working(false)}
  }

  return <div className="api-settings">
    <section className="api-connections" aria-label="Available models">
      <div className="api-row">
        <Cpu size={18}/><strong className="flex-1">Local model</strong>
        <Button size="sm" variant="outline" disabled={!selected} onClick={()=>{selectApi();onChoose?.()}}>{selected?'Use local':'Active'}</Button>
      </div>
      {items.map(m=><div className="api-row" key={m.id}>
        <Cloud size={18}/>
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]"><strong>{m.model}</strong><p>{m.host} · {m.remember?'Saved on this PC':'This session'}</p></div>
        <Button size="sm" variant="ghost" disabled={busy} onClick={()=>change({op:'remove',id:m.id})}>Remove</Button>
        <Button size="sm" disabled={selected?.id===m.id||busy} onClick={()=>{selectApi(m);onChoose?.()}}>{selected?.id===m.id?'Active':'Use'}</Button>
      </div>)}
    </section>
    {note && <p role="status"><Check className="mr-1 inline text-primary" size={16}/>{note}</p>}
    <div className="api-connect">
      <h3><KeyRound size={17} className="text-primary"/>Connect an API</h3>
      {results ? <>
        <p>Choose a model from {target && new URL(target.url).host}. Selecting a model switches text chat to this provider.</p>
        <Input type="search" aria-label="Search API models" placeholder="Search models…" value={query} onChange={e=>filter(e.target.value)}/>
        <div className="api-results">
          {matches.map(id=><div className="api-row" key={id}>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{id}</span>
            <Button size="sm" variant="outline" aria-label={'Use '+id} disabled={busy} onClick={()=>change({op:'select',id:results.id,model:id})}>Use</Button>
          </div>)}
          {!matches.length && <p className="p-3">No match. Try another name.</p>}
        </div>
        <button type="button" className="justify-self-start text-sm text-primary" disabled={busy} onClick={reset}>Use another key</button>
      </> : <form onSubmit={e=>{e.preventDefault();if(target&&key.trim())void change({...input,op:direct?'add':'discover',model:direct?model.trim():undefined,key:key.trim()})}}>
        <fieldset disabled={busy}>
          <label>API key<Input required type="password" placeholder="Paste your provider key" autoComplete="off" spellCheck={false} maxLength={4096} value={key}
            onChange={e=>{setKey(e.target.value);fail('');status('')}}/></label>
          <label><span>Provider {suggested&&!provider&&<small className="ml-2 text-primary">Suggested from key</small>}</span>
            <select aria-label="Provider" value={current} onChange={e=>{
              choose(e.target.value);setUrl('');setModel('');setFormat('chat');setAuth('bearer');fail('')
            }}>
              <option value="" disabled>Choose a provider</option>
              <option value="Compatible">Custom endpoint</option>
              {presets.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          {custom && <>
            <label>API URL<Input required type="url" autoComplete="off" spellCheck={false} placeholder="https://example.org/v1" value={url} onChange={e=>{setUrl(e.target.value);fail('')}}/></label>
            <p>Enter an HTTPS base ending in /v1 or a slash, or the full chat endpoint. Keep your key out of the URL.</p>
            <div className="api-options">
              <label>Request format<select value={format} onChange={e=>{setFormat(e.target.value);setAuth(e.target.value==='messages'?'x-api-key':'bearer')}}>
                <option value="chat">Chat Completions</option><option value="messages">Messages</option><option value="responses">Responses</option>
              </select></label>
              <label>Authentication<select value={auth} onChange={e=>setAuth(e.target.value)}>
                <option value="bearer">Bearer token</option><option value="x-api-key">x-api-key</option><option value="api-key">api-key</option>
              </select></label>
            </div>
          </>}
          <div className="flex flex-wrap gap-4 text-sm">
            <span><input id="api-stream" type="checkbox" checked={stream} onChange={e=>setStream(e.target.checked)}/> <label htmlFor="api-stream" style={{display:"inline"}}>Stream replies</label></span>
            <span><input id="api-save" type="checkbox" checked={remember} onChange={e=>rememberKey(e.target.checked)}/> <label htmlFor="api-save" style={{display:"inline"}}>Remember key on this PC</label></span>
          </div>
          {direct && <label>Model ID<Input required maxLength={200} placeholder="Model ID from your API provider" value={model} onChange={e=>setModel(e.target.value)}/></label>}
          {target && <p className="api-target">{direct?'Chat endpoint':'Model list'} · <bdi>{direct?target.url:target.listUrl}</bdi></p>}
          {custom && url && !target && <p role="alert">Enter an HTTPS URL without credentials, query parameters or fragments.</p>}
          {key && !current && <p>Choose the service that issued your key or use Custom endpoint.</p>}
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" disabled={!target||!key.trim()||(direct&&!model.trim())}>{!direct&&<Search size={15}/>}{busy?'Connecting…':direct?'Add and use':'Find models'}</Button>
            {!!target?.listUrl && <button className="text-sm text-primary" type="button" onClick={()=>{enterManually(!manual);fail('')}}>{direct?'Browse available models':'Enter model ID'}</button>}
          </div>
        </fieldset>
      </form>}
      {error && <p role="alert">{error}</p>}
    </div>
    <p>By default, keys last until you quit. Remembered keys are encrypted for this Windows user. Remove the connection to forget it. Disable streaming for providers that require a single response.</p>
    <p>API chat sends your text, selected skill and up to five recent exchanges with that model. Charges may apply. Temporary chats and Yuri use the local model.</p>
  </div>
}
