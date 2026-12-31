'use client'
import {useState} from 'react'
import {Button} from './ui/button'
import {columnStats,readSheet,tableRows,workbook} from '@/lib/office'

export function ExportOffice({text}:{text:string}){
 const [message,status]=useState(''),[busy,wait]=useState(false)
 async function save(format:'docx'|'pptx'){
   wait(true);status('')
   try{
     const {docx,deck}=await import('@/lib/office')
     const bytes=format==='docx'?new Uint8Array(docx(text)).buffer:await deck(text)
     const link=document.createElement('a')
     link.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.'+(format==='docx'?'wordprocessingml.document':'presentationml.presentation')}))
     link.download='X1-draft.'+format
     link.click()
     setTimeout(()=>URL.revokeObjectURL(link.href),30000)
   }catch(e){status(e instanceof Error?e.message:'Could not create the file.')}
   finally{wait(false)}
 }
 return <><Button variant="outline" disabled={busy||!text.trim()} onClick={()=>save('docx')}>Word (.docx)</Button>
  <Button variant="outline" disabled={busy||!text.trim()} onClick={()=>save('pptx')}>PowerPoint (.pptx)</Button>
  <small role="status" className="w-full text-muted-foreground">{message||'For slides, use a title on the first line. Separate slides with --- on its own line.'}</small></>
}

export function Spreadsheet(){
 const [book,load]=useState<File>(),[sheets,list]=useState<number[]>([]),[sheet,pick]=useState(1)
 async function select(file:File,id:number){
   const ids:number[]=[]
   wait(true);status('');set([]);pick(id);load(file)
   try{set(await readSheet(file,id,ids));choose(0)}
   catch(err){status(err instanceof Error?err.message:'Could not load this file.')}
   finally{list(ids.sort((a,b)=>a-b));wait(false)}
 }
 const [rows,set]=useState<string[][]>([]),[col,choose]=useState(0),[message,status]=useState(''),[loading,wait]=useState(false)
 const stats=columnStats(rows,col)
 const peak=Math.max(1,...stats.values.map(Math.abs))
 return <div className="grid min-w-0 gap-3 text-sm">
   <input type="file" aria-label="Spreadsheet" accept=".xlsx,.csv" disabled={loading} onChange={async e=>{
     const file=e.target.files?.[0]
     if(!file)return
     e.target.value='';await select(file,1)
   }}/>
   {book&&sheets.length>1&&<select aria-label="Worksheet" className="rounded-xl border bg-background p-2" disabled={loading} value={sheet} onChange={e=>void select(book,+e.target.value)}>{sheets.map(id=><option key={id} value={id}>Worksheet {id}</option>)}</select>}
   <p className="text-xs text-muted-foreground">CSV or numbered Excel worksheets · Local only · First row as headers. Uses plain numbers and raw Excel values. Skips formulas, blanks and text. Date cells may appear as serial numbers.</p>
   {message&&<p role="alert">{message}</p>}
   {!!rows.length&&<>
     <select className="min-w-0 rounded-xl border bg-background p-2" aria-label="Analyze column" value={col} onChange={e=>choose(+e.target.value)}>{rows[0].map((title,i)=><option key={i} value={i}>{title||'Column '+(i+1)}</option>)}</select>
     <div className="rounded-xl bg-secondary p-3"><strong>Total {stats.total.toLocaleString(undefined,{maximumFractionDigits:8})} · Average {stats.mean?.toLocaleString(undefined,{maximumFractionDigits:8})??'—'}</strong><p>{stats.count} numbers · {stats.skipped} skipped</p></div>
     <div className="space-y-1">{stats.values.slice(0,12).map((v,i)=><div className="flex items-center gap-2" key={i}><span className="w-24 truncate">{v}</span><div className="flex-1"><div className={'h-2 rounded '+(v<0?'bg-red-400':'bg-primary')} style={{width:Math.abs(v)*100/peak+'%'}}/></div></div>)}</div>
     <div className="max-h-52 overflow-auto"><table><tbody>{rows.slice(0,15).map((row,i)=><tr key={i}>{Array.from({length:rows[0].length},(_,j)=><td className="max-w-52 truncate border p-2 text-xs" key={j}>{row[j]}</td>)}</tr>)}</tbody></table></div>
   </>}
 </div>
}

export function ReplyChart({text}:{text:string}){
 const [col,choose]=useState(1)
 if(!text.includes('|')||text.length>100000)return null
 const rows=tableRows(text)
 if(!rows.length)return null
 const stats=columnStats(rows,col)
 const max=Math.max(1,...stats.values.map(Math.abs))
 const save=()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([new Uint8Array(workbook(rows)).buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
   a.download='X1-table.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 return <details className="my-3 rounded-xl border p-3 text-sm">
 <summary className="cursor-pointer">Chart &amp; Excel · {rows.length-1} rows</summary>
 <div className="my-3 flex flex-wrap items-center gap-2"><select aria-label="Chart column" className="max-w-full rounded-md bg-secondary p-2" value={col} onChange={e=>choose(+e.target.value)}>
 {rows[0].map((h,i)=><option key={i} value={i}>{h||i+1}</option>)}</select>
 <Button size="sm" variant="outline" onClick={save}>Export .xlsx</Button></div>
 {stats.count?<><p className="mb-3 text-xs text-muted-foreground">Sum {stats.total.toLocaleString()} · Average {stats.mean?.toLocaleString()} · {stats.skipped} skipped</p>
 {rows.slice(1,31).map((row,i)=>{
 const n=columnStats([rows[0],row],col).values[0]
 return n!==undefined&&<div key={i} className="flex items-center gap-3 py-1"><span className="w-24 truncate" title={row[0]}>{row[0]}</span><span className="flex-1"><span className={'block h-2 rounded-full '+(n<0?'bg-red-400':'bg-primary')} style={{width:Math.abs(n)/max*100+'%'}}/></span>{n}</div>
 })}</>:<p>Choose a column with plain numbers to draw a chart.</p>}
 </details>
}
