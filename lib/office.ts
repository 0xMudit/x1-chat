import {zipSync,strToU8,strFromU8,Unzip,UnzipInflate} from 'fflate'

const xml=(s:string)=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
export function docx(text:string){
 const paragraphs=text.split(/\r?\n/).map((line,i)=>{
   const heading=!i||/^#+ /.test(line)
   return '<w:p><w:r><w:rPr>'+(heading?'<w:b/><w:color w:val="AE4823"/><w:sz w:val="32"/>':'<w:sz w:val="22"/>')+'</w:rPr><w:t xml:space="preserve">'+xml(line.replace(/^#+ /,''))+'</w:t></w:r></w:p>'
 }).join('')
 return zipSync({
   '[Content_Types].xml':strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
   '_rels/.rels':strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
   'word/document.xml':strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+paragraphs+'</w:body></w:document>')
 })
}
export async function deck(text:string){
 const Pptx=(await import('pptxgenjs')).default
 const file=new Pptx()
 file.layout='LAYOUT_WIDE'
 file.author='X1 Chat'
 const pages=text.trim().split(/\n(?:---\s*\n|(?=##? ))/)
 if(pages.length>40)throw Error('Use up to 40 sections for slides.')
 pages.forEach((page,i)=>{
   const [title,...body]=page.trim().replace(/^#+ /,'').split('\n')
   if(title.length>180||body.join('\n').length>1400)throw Error('Use short headings and up to 1,400 characters per section. Separate slides with --- on its own line.')
   const slide=file.addSlide()
   slide.background={color:'1B1A1F'}
   slide.addText('X1   /   '+String(i+1).padStart(2,'0'),{x:0.8,y:0.55,w:4,h:0.35,fontSize:14,color:'FFA47C',bold:true})
   slide.addText(title,{x:0.8,y:1.08,w:11.7,h:1.32,fontSize:35,bold:true,color:'FFF3EC',fit:'shrink'})
   slide.addText(body.join('\n').trim(),{x:0.8,y:2.65,w:11.6,h:4.15,valign:'top',fontSize:20,color:'EEE8E6',fit:'shrink',paraSpaceAfter:9})
 })
 return file.write({outputType:'arraybuffer',compression:true}) as Promise<ArrayBuffer>
}
export function csv(text:string){
 const rows:string[][]=[]
 let cell='',row:string[]=[],quoted=false
 for(let i=0;i<=text.length;i++){
   const c=text[i]
   if(i===text.length&&quoted)throw Error('Unclosed CSV quote.')
   if(c==='"'){
     if(quoted&&text[i+1]==='"'){cell+='"';i++}
     else quoted=!quoted
   }else if(i===text.length||(!quoted&&[',','\n','\r'].includes(c))){
     row.push(cell);cell=''
     if(row.length>100||rows.length>10000)throw Error('Use up to 100 columns and 10,000 rows.')
     if(c!==','){
       if(row.some(t=>t.trim()))rows.push(row)
       row=[]
       if(c==='\r'&&text[i+1]==='\n')i++
     }
   }else cell+=c
 }
 return rows
}
export function columnStats(rows:string[][],index:number){
 const values=rows.slice(1).map(r=>r[index]?.trim()||'').filter(t=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(t)).map(Number).filter(Number.isFinite)
 const total=values.reduce((a,b)=>a+b,0)
 return {count:values.length,skipped:rows.length-1-values.length,total,mean:values.length?total/values.length:null,values}
}
// Only plain values in sheet1. Skip macros, formulas, external links and embedded objects.
export function xlsx(data:Uint8Array){
 const parts:Record<string,string>={}
 let bytes=0
 const unzip=new Unzip(file=>{
   if(!/^xl\/(sharedStrings|worksheets\/sheet1)\.xml$/.test(file.name))return
   const decoder=new TextDecoder()
   file.ondata=(err,chunk,final)=>{
     if(err)throw err
     bytes+=chunk.length
     if(bytes>6000000)throw Error('Sheet contents exceed 6 MB.')
     parts[file.name]=(parts[file.name]||'')+decoder.decode(chunk,{stream:!final})
   }
   file.start()
 })
 unzip.register(UnzipInflate)
 for(let i=0;i<data.length;i+=2048)unzip.push(data.subarray(i,i+2048),i+2048>=data.length)
 function parse(key:string){
   const source=parts[key]||'<empty/>'
   if(/<!DOCTYPE|<!ENTITY/i.test(source))throw Error('Unsupported XML.')
   const result=new DOMParser().parseFromString(source,'application/xml')
   if(result.querySelector('parsererror'))throw Error('Invalid Excel file.')
   return result
 }
 const strings=Array.from(parse('xl/sharedStrings.xml').getElementsByTagNameNS('*','si'),e=>e.textContent||'')
 const rows=parse('xl/worksheets/sheet1.xml').getElementsByTagNameNS('*','row')
 if(rows.length>10000)throw Error('Use up to 10,000 rows.')
 return Array.from(rows,row=>{
   const result:string[]=[]
   for(const cell of Array.from(row.getElementsByTagNameNS('*','c'))){
     const name=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0]||''
     const index=Array.from(name).reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1
     if(index<0||index>=100)throw Error('Use columns A through CV.')
     const type=cell.getAttribute('t')
     const value=cell.getElementsByTagNameNS('*','v')[0]?.textContent||''
     result[index]=cell.getElementsByTagNameNS('*','f').length?'':type==='s'?strings[Number(value)]||'':type==='inlineStr'?cell.textContent||'':value
   }
   return result
 })
}
export async function readSheet(file:File){
 if(file.size>4000000)throw Error('Choose a spreadsheet under 4 MB.')
 const data=new Uint8Array(await file.arrayBuffer())
 const rows=/\.xlsx$/i.test(file.name)?xlsx(data):csv(strFromU8(data).replace(/^\uFEFF/,''))
 if(rows.length<2||!rows[0].length)throw Error('Include headers and at least one row of data in sheet1 or CSV.')
 return rows
}
