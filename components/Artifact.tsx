'use client'
import {createElement,useMemo,useState,type ReactNode} from 'react'
import {chartData,draftSource} from '@/lib/studio'
import {MarkdownContent} from './MarkdownContent'
import {downloadText} from '@/lib/utils'
import {localAnswer} from '@/lib/local-answer'

// Rebuild a small declarative subset in React. Never mount supplied HTML,
// execute expressions, load remote assets or forward event attributes.
const tags=new Set('p span b i em strong small h1 h2 h3 h4 hr br pre code div section article main header footer ul ol li table thead tbody tr td th details summary button blockquote'.split(' '))
export function markup(input:string):ReactNode{
 const template=document.createElement('template')
 const body=input.replace(/^[^<]*?(?:return\s*\(?\s*)?(?=<)/,'').replace(/>\s*\)?\s*;?\s*}\s*$/, '>')
 template.innerHTML=body.replace(/style=\{\{([^{}]+)\}\}/g,(_,v:string)=>'style="'+v.replace(/['"]/g,'').replace(/,/g,';').replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+'"')
 let left=600
 function convert(node:Node,n:number,depth:number):ReactNode{
  if(--left<0||depth>28)return null
  if(node.nodeType===Node.TEXT_NODE)return node.textContent
  if(!(node instanceof HTMLElement)||!tags.has(node.localName))return null
  const style:Record<string,string>={}
  for(const prop of ['color','backgroundColor','fontSize','fontWeight','borderRadius','padding','textAlign','margin','border','display','gap'] as const){
   const v=node.style[prop]
   if(v&&v.length<65&&!/url|var\(|image|expression/i.test(v))style[prop]=v
  }
  const children=Array.from(node.childNodes,(c,i)=>convert(c,i,depth+1))
  return createElement(node.localName,{key:n,style,...(node.localName==='button'?{type:'button',disabled:true}:{})},...children)
 }
 return Array.from(template.content.childNodes,(c,i)=>convert(c,i,0))
}
export function Artifact({reply}:{reply:string}){
 const [code,edit]=useState(()=>draftSource(reply)),[format,choose]=useState(/<\w+/.test(reply)?'Markup':'Document')
 const [prompt,ask]=useState(''),[status,set]=useState('')
 const rows=chartData(code),max=Math.max(1,...rows.map(r=>r.value))
 const preview=useMemo(()=>format==='Markup'&&typeof document!=='undefined'?markup(code):null,[code,format])
 async function generate(){
   set('Drafting locally…')
   try{
    const task=format==='Markup'?'a static HTML or JSX fragment with inline styles and no scripts, handlers or external assets':format==='Chart'?'CSV rows of label,positive number only':'a Markdown document'
    const result=await localAnswer('local','Write only '+task+' for this request: '+prompt.trim(),AbortSignal.timeout(90000))
    edit(draftSource(result));set('')
   }catch{set('Could not create the draft. Check the local model.')}
 }
 return <>
  <h3>Live preview</h3>
  <div className="st-actions">{['Document','Markup','Chart'].map(t=><button key={t} aria-pressed={format===t} onClick={()=>choose(t)}>{t}</button>)}</div>
  <p>{format==='Markup'?'Static HTML & React JSX. Basic inline styles only. Scripts and events stay off.':format==='Chart'?'One row per bar, such as Sales,42.':'Edit Markdown to preview a document.'}</p>
  <form onSubmit={e=>{e.preventDefault();void generate()}}><input aria-label="Draft request" placeholder="Describe what to create…" maxLength={600} value={prompt} onChange={e=>ask(e.target.value)}/><button disabled={!prompt.trim()||status.startsWith('Drafting')}>Create</button></form>
  {status&&<p role="status">{status}</p>}
  <textarea rows={7} aria-label="Artifact source" maxLength={60000} value={code} onChange={e=>edit(e.target.value)}/>
  <div className="st-actions"><button disabled={!reply} onClick={()=>edit(draftSource(reply))}>Use last reply</button>
  <button disabled={!code} onClick={()=>downloadText(code,'X1-draft.'+(format==='Document'?'md':'txt'),'text/plain')}>Save source</button></div>
  <div className="st-preview">{format==='Markup'?preview:format==='Document'?<MarkdownContent content={code}/>:rows.length?rows.map((r,i)=><div key={i}>{r.name} · {r.value}<div className="my-2 h-3 rounded-full bg-orange-400" style={{width:r.value/max*100+'%'}}/></div>):'Add label,number rows to begin.'}</div>
 </>
}
