const MAX_JSONL_RECORDS=10000
function parseJsonLines(text:string):string[]{
 const pages:string[]=[]
 const lines=text.split(/\r?\n/)
 for(let i=0;i<lines.length;i++){
   const raw=lines[i]
   if(/^[ \t\r]*$/.test(raw))continue
   if(pages.length>=MAX_JSONL_RECORDS)throw Error('Use a JSON Lines document with at most 10,000 records.')
   try{
     JSON.parse(raw)
   }catch{
     throw Error(`Invalid JSON Lines record on line ${i+1}.`)
   }
   pages.push(raw.trim())
 }
 return pages
}
export type SourceFile={name:string;pages:string[]}
export async function extract(file:File):Promise<SourceFile>{
 if(file.size>12*1024*1024)throw Error('Choose a document smaller than 12 MB.')
 let pages:string[]
 if(/\.pdf$/i.test(file.name)){
  const data=await file.arrayBuffer()
  pages=await new Promise<string[]>((resolve,reject)=>{
    const worker=new Worker('/yuri/pdf.mjs',{type:'module'})
    const timer=setTimeout(()=>finish('PDF processing timed out.'),70000)
    function finish(error?:string,values?:string[]){worker.terminate();clearTimeout(timer);if(error||!values)reject(Error(error||'Unreadable PDF.'));else resolve(values)}
    worker.onmessage=({data})=>finish(data.error,data.pages)
    worker.onerror=()=>finish('Could not open this PDF locally.')
    worker.postMessage(data,[data])
  })
 }else{
   const bytes=new Uint8Array(await file.arrayBuffer())
   const encoding=bytes[0]===0xff && bytes[1]===0xfe ? 'utf-16le'
     : bytes[0]===0xfe && bytes[1]===0xff ? 'utf-16be' : 'utf-8'
   const text=new TextDecoder(encoding).decode(bytes)
   if(text.length>800000||text.includes('\0'))throw Error('Use a UTF-8 or BOM-marked UTF-16 text document with at most 800,000 characters.')
   pages=/\.(jsonl|ndjson)$/i.test(file.name) ? parseJsonLines(text) : [text]
 }
 if(!pages.some(p=>p.trim()))throw Error('No readable text. Scanned PDFs need OCR first.')
 return {name:file.name,pages}
}
export function evidence(source:SourceFile,question:string,budget=4800){
 const terms=Array.from(new Set(question.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[]))
 const ref=/\bpage\s+(\d+)/i.exec(question)?.[1]
 const snippets:{page:number;text:string;score:number}[]=[]
 source.pages.forEach((text,index)=>{
   for(let i=0;i<text.length;i+=850){
    const part=text.slice(i,i+920),lower=part.toLowerCase()
    const score=terms.reduce((n,w)=>n+Number(lower.includes(w)),0)+(ref===String(index+1)?50:0)
    if(part.trim())snippets.push({page:index+1,text:part,score})
   }
 })
 const ranked=snippets.sort((a,b)=>b.score-a.score)
 const limit=Math.max(0,Math.ceil(budget/900))
 const seen=new Set<number>()
 const first=new Set<(typeof ranked)[number]>()
 const chosen:typeof ranked=[]
 // Prefer multiple matching pages before repeating one overlapping passage.
 for(const row of ranked){
   if(row.score<=0||chosen.length>=limit)break
   if(seen.has(row.page))continue
   seen.add(row.page);first.add(row);chosen.push(row)
 }
 for(const row of ranked){
   if(chosen.length>=limit)break
   if(!first.has(row))chosen.push(row)
 }
 return chosen.map(v=>'[p. '+v.page+'] '+v.text).join('\n').slice(0,budget)
}
