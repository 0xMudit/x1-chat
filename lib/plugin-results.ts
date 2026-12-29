// The stored envelope keeps untrusted tool output separate from assistant prose.
// Read it only at display time, including results saved by previous versions.
export type PluginRow = {title?:string; url?:string; body:string}

function link(value:unknown){
  if(typeof value!=='string'||!/^https?:\/\//i.test(value))return
  try{
    const u=new URL(value)
    if(!u.username && !u.password)return u.href
  }catch{ /* Show the text without making it a link. */ }
}

function rowsOf(value:unknown,depth=0):PluginRow[]{
  if(depth>5)return [{body:'…'}]
  if(typeof value==='string'){
    const s=value.trim()
    if(/^[\[{"]/.test(s)){
      try{return rowsOf(JSON.parse(s),depth+1)}catch{ /* Plain text or several text blocks. */ }
      const lines=s.split('\n')
      if(lines.length>1 && lines.every(l=>/^[\[{"]/.test(l.trim())))
        return rowsOf(lines,depth+1)
      // Older clients cut off long JSON mid-record. Recover complete Notion hits.
      if(/^\{\s*"results"\s*:\s*\[/.test(s)){
        const hits=[]
        for(const [part] of s.matchAll(/\{(?:[^{}"\\]|"(?:[^"\\]|\\.)*")*\}/g)){
          try{hits.push(JSON.parse(part))}catch{break}
        }
        if(hits.length)return [...rowsOf(hits,depth+1),{body:'Some results were cut short.'}]
      }
    }
    const entries=s.split('\n').map(line=>line.match(/^(.+) — (https?:\/\/\S+)$/i))
    if(entries.every(m=>m && link(m[2])))return entries.slice(0,12).map(m=>({title:m![1],url:link(m![2]),body:''}))
    return s?[{body:s}]:[]
  }
  if(Array.isArray(value)){
    const rows:PluginRow[]=[]
    for(const item of value.slice(0,12)){
      rows.push(...rowsOf(item,depth+1))
      if(rows.length>=12)break
    }
    return rows.slice(0,12)
  }
  if(!value || typeof value!=='object')return value==null?[]:[{body:String(value)}]
  const obj=value as Record<string,unknown>
  for(const key of ['results','items','files','data','content']){
    if(Array.isArray(obj[key]))return rowsOf(obj[key],depth+1)
  }
  const title=[obj.title,obj.name].find((x):x is string=>typeof x==='string' && !!x.trim())
  const url=link(obj.url??obj.webViewLink??obj.contentUrl)
  const body=[obj.highlight,obj.snippet,obj.description,obj.text,obj.content,obj.plain_text,obj.message,obj.data,obj.result]
    .find((x):x is string=>typeof x==='string' && !!x.trim())
  if(!title && !url && body)return rowsOf(body,depth+1)
  if(title || url)return [{title,url,body:body||''}]
  // Keep unfamiliar fields visible without a horizontal JSON code block.
  return Object.entries(obj).slice(0,12).map(([key,val])=>({
    title:key.replaceAll('_',' '),body:typeof val==='string'?val:JSON.stringify(val,null,2)
  }))
}

export function pluginResult(content:string){
  const match=/^([A-Za-z][\w -]{0,31}) returned a result\.\n\n~~~text\n([\s\S]{0,16000})\n~~~$/.exec(content)
  if(!match)return
  const rows=rowsOf(match[2].replace(/[\u202a-\u202e\u2066-\u2069]/g,''))
  return {service:match[1],rows:rows.length?rows:[{body:'No matching results.'}]}
}
