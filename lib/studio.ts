import {unzipSync,strFromU8} from 'fflate'
import {extract,type SourceFile} from './documents'

export type LibraryItem=SourceFile & {path:string}
export async function readSource(file:File):Promise<LibraryItem>{
 const path=file.webkitRelativePath||file.name
 if(!/\.docx$/i.test(file.name))return {...await extract(file),path}
 if(file.size>12*1024*1024)throw Error('Word file exceeds 12 MiB.')
 const entry=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>f.name==='word/document.xml'&&f.originalSize>0&&f.originalSize<=4000000})['word/document.xml']
 if(!entry)throw Error('No readable Word document under 4 MB.')
 const xml=new DOMParser().parseFromString(strFromU8(entry),'application/xml')
 if(xml.querySelector('parsererror'))throw Error('Invalid Word document.')
 const pages=Array.from(xml.getElementsByTagNameNS('*','p'),p=>Array.from(p.getElementsByTagNameNS('*','t'),t=>t.textContent).join('')).filter(Boolean)
 if(!pages.length)throw Error('No paragraphs found.')
 return {name:file.name,path,pages}
}
const filler = new Set('the of and what are how why who is in my this does for with that can you about which to many have has its from tell me test document documents file files please according do was when did where'.split(' '))
function terms(text:string){
 return Array.from(new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(w=>!filler.has(w))))
}

// Quote the actual source for fact lookups. Keep short adjacent sentences
// together so that a pronoun and its subject remain connected.
export function citedEvidence(hits: {text:string}[],query:string){
 const words=terms(query).slice(0,24)
 if(!words.length)return ''
 const candidates=hits.flatMap((hit,i)=>{
  const sentences=hit.text.trim().split(/(?<=[.!?])\s+|\n+/)
  return sentences.map((line,j)=>{
   const excerpt=[line,sentences[j+1]].filter(Boolean).join(' ')
   const tokens=new Set(terms(excerpt))
   return {excerpt,ref:i+1,score:words.filter(word=>tokens.has(word)).length}
  })
 }).sort((a,b)=>b.score-a.score)
 const best=candidates[0]
 return best && best.score===words.length ? best.excerpt+' ['+best.ref+']' : ''
}

export function passages(docs:LibraryItem[],query:string){
 const words=terms(query).slice(0,24)
 const hits:{ref:string;text:string;score:number}[]=[]
 for(const doc of docs)doc.pages.forEach((page,n)=>{
  for(let i=0;i<page.length;i+=650){
   const text=page.slice(i,i+740),tokens=new Set(terms(text))
   const score=words.reduce((sum,w)=>sum+Number(tokens.has(w)),0)
   if(!score)continue
   const label=/\.pdf$/i.test(doc.name)?'page':/\.docx$/i.test(doc.name)?'paragraph':'section'
   hits.push({ref:doc.path+' · '+label+' '+(n+1)+(i?' · offset '+i:''),score,text})
  }
 })
 const ranked=hits.sort((a,b)=>b.score-a.score)
 const seen=new Set<string>()
 const first=ranked.filter(h=>{const path=h.ref.split(' · ')[0];if(seen.has(path))return false;seen.add(path);return true})
 return [...first.slice(0,3),...ranked.filter(h=>!first.slice(0,3).includes(h))].slice(0,5)
}
export function chartData(input:string){
 return input.split('\n').slice(0,32).flatMap(line=>{
  const m=/^\s*([^,|\t]{1,60})[,|\t]\s*(\d+(?:\.\d+)?)\s*$/.exec(line)
  return m&&Number.isFinite(+m[2])?[{name:m[1],value:+m[2]}]:[]
 })
}
export type Job={id:string;kind:'reminder'|'brief'|'report';text:string;next:number;repeat:'once'|'daily'|'weekly';result?:string;ran?:number;requested?:boolean}
// Interrupted drafts are safe to retry. Reminders may contain any literal text.
export function jobDue(job:Job, now:number) {
 return job.requested===true || (job.next>0 && job.next<=now) ||
   (job.kind!=='reminder' && job.result==='Running…')
}
export function nextAfterRun(job:Job, now:number){
 if(job.repeat==='once')return 0
 return job.next>now ? job.next : advance(job,now)
}
export function advance(job:Job,now:number){
 if(job.repeat==='once')return 0
 const d=new Date(job.next)
 const interval=job.repeat==='daily'?1:7
 do{d.setDate(d.getDate()+interval)}while(d.getTime()<=now)
 return d.getTime()
}
export function isJob(x:Job){
 return x&&typeof x.id==='string'&&['report','brief','reminder'].includes(x.kind)&&typeof x.text==='string'&&x.text.length<=500&&typeof x.next==='number'&&(x.next===0||x.next>1e12&&x.next<5e12)&&['once','daily','weekly'].includes(x.repeat)&&(x.result===undefined||typeof x.result==='string')&&(x.requested===undefined||typeof x.requested==='boolean')
}
export function draftSource(input:string){
 return (input.match(/\x60\x60\x60(?:html|jsx|tsx|javascript|js|csv|markdown)?[ \t]*\r?\n([\s\S]+?)\x60\x60\x60/i)?.[1]||input).trim().slice(0,60000)
}
