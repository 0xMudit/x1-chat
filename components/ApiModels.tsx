'use client'
import {useState} from 'react'
import {selectApi,useApi,type ApiInput} from '@/lib/api-models'
import {Button} from './ui/button'
import {Input} from './ui/input'

export function ApiModels(){
  const {items,selected}=useApi()
  const [provider,choose]=useState('OpenAI')
  const [model,setModel]=useState('')
  const [url,setUrl]=useState('')
  const [key,setKey]=useState('')
  const [busy,working]=useState(false)
  const [note,status]=useState('')
  async function change(arg:ApiInput){
    if(!window.yuri?.apiModels)return status('Open the updated Windows app to add an API model.')
    working(true);status('')
    try{
      const r=await window.yuri.apiModels(arg)
      if(!r.items)return status(r.error||'Unable to change API models.')
      if(arg.op==='remove'&&selected?.id===arg.id)selectApi()
      useApi.setState({items:r.items})
      if(arg.op==='add'){setKey('');setModel('');status('Added for this session. Choose Use to switch.')}
    }catch{status('Could not change the connection.')}
    finally{working(false)}
  }
  return <div className="grid gap-4 py-4">
    <div className="rounded-2xl border px-4">
      <div className="pref-row"><strong>Local model</strong><Button size="sm" disabled={!selected} onClick={()=>selectApi()}>{selected?'Use local':'Active'}</Button></div>
      {items.map(m=><div className="pref-row flex-wrap" key={m.id}>
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]"><strong>{m.model}</strong><p>{m.host}</p></div>
        <Button size="sm" variant="outline" disabled={busy} onClick={()=>change({op:'remove',id:m.id})}>Remove</Button>
        <Button size="sm" disabled={selected?.id===m.id||busy} onClick={()=>selectApi(m)}>{selected?.id===m.id?'Active':'Use'}</Button>
      </div>)}
    </div>
    <p className="pref-help">API chat sends your text, selected skill and up to five recent exchanges with that model to the provider. Charges may apply. Saved memory, local chats, temporary chats, files, images and Yuri stay local.</p>
    <h3>Add a model</h3>
    <form className="grid gap-3" onSubmit={e=>{e.preventDefault();void change({op:'add',provider,model:model.trim(),key:key.trim(),url:url.trim()})}}>
      <label>Provider<select className="mt-1 block w-full" value={provider} onChange={e=>{choose(e.target.value);setKey('');setUrl('');setModel('')}}>
        <option value="OpenAI">OpenAI · GPT</option><option value="Claude">Anthropic · Claude</option><option value="Compatible">OpenAI-compatible API</option>
      </select></label>
      {provider==='Compatible' && <label>Full chat completions endpoint<Input type="url" required placeholder="https://example.org/v1/chat/completions" value={url} onChange={e=>{setKey('');setUrl(e.target.value)}}/></label>}
      <label>Model ID<Input required maxLength={160} placeholder="Model ID from your API provider" value={model} onChange={e=>setModel(e.target.value)}/></label>
      <label>API key<Input required type="password" autoComplete="off" maxLength={4096} value={key} onChange={e=>setKey(e.target.value)}/></label>
      <p className="pref-help">Use a key issued for this provider. X1 keeps it in memory until you remove the model or quit the app. Closing to the tray keeps it running.</p>
      <Button className="justify-self-start" disabled={busy}>Add for this session</Button>
    </form>
    <p role="status">{note}</p>
  </div>
}
