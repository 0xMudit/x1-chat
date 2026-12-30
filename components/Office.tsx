'use client'
import {useState} from 'react'
import {Button} from './ui/button'
import {columnStats,readSheet} from '@/lib/office'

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
 const [rows,set]=useState<string[][]>([]),[col,choose]=useState(0),[message,status]=useState(''),[loading,wait]=useState(false)
 const stats=columnStats(rows,col)
 const peak=Math.max(1,...stats.values.map(Math.abs))
 return <div className="grid min-w-0 gap-3 text-sm">
   <input type="file" aria-label="Spreadsheet" accept=".xlsx,.csv" disabled={loading} onChange={async e=>{
     const file=e.target.files?.[0]
     if(!file)return
     e.target.value='';set([]);status('');wait(true)
     try{set(await readSheet(file));choose(0)}
     catch(err){status(err instanceof Error?err.message:'Could not load this file.')}
     finally{wait(false)}
   }}/>
   <p className="text-xs text-muted-foreground">CSV or Excel sheet1 · Local only · First row as headers. Uses plain numbers and raw Excel values. Skips formulas, blanks and text. Date cells may appear as serial numbers.</p>
   {message&&<p role="alert">{message}</p>}
   {!!rows.length&&<>
     <select className="min-w-0 rounded-xl border bg-background p-2" aria-label="Analyze column" value={col} onChange={e=>choose(+e.target.value)}>{rows[0].map((title,i)=><option key={i} value={i}>{title||'Column '+(i+1)}</option>)}</select>
     <div className="rounded-xl bg-secondary p-3"><strong>Total {stats.total.toLocaleString(undefined,{maximumFractionDigits:8})} · Average {stats.mean?.toLocaleString(undefined,{maximumFractionDigits:8})??'—'}</strong><p>{stats.count} numbers · {stats.skipped} skipped</p></div>
     <div className="space-y-1">{stats.values.slice(0,12).map((v,i)=><div className="flex items-center gap-2" key={i}><span className="w-24 truncate">{v}</span><div className="flex-1"><div className={'h-2 rounded '+(v<0?'bg-red-400':'bg-primary')} style={{width:Math.abs(v)*100/peak+'%'}}/></div></div>)}</div>
     <div className="max-h-52 overflow-auto"><table><tbody>{rows.slice(0,15).map((row,i)=><tr key={i}>{Array.from({length:rows[0].length},(_,j)=><td className="max-w-52 truncate border p-2 text-xs" key={j}>{row[j]}</td>)}</tr>)}</tbody></table></div>
   </>}
 </div>
}
