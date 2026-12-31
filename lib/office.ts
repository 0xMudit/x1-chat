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
// Only plain values in numbered worksheets. Skip macros, formulas, external links and embedded objects.
export function xlsx(data:Uint8Array,sheet=1,available?:number[]){
 const parts:Record<string,string>={}
 let bytes=0
 const unzip=new Unzip(file=>{
   const id=/^xl\/worksheets\/sheet([1-9]\d{0,3})\.xml$/.exec(file.name)
   if(id&&available&&!available.includes(+id[1])&&available.length<100)available.push(+id[1])
   if(file.name!=='xl/sharedStrings.xml'&&file.name!=='xl/worksheets/sheet'+sheet+'.xml')return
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
 const rows=parse('xl/worksheets/sheet'+sheet+'.xml').getElementsByTagNameNS('*','row')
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
export async function readSheet(file:File,sheet=1,available?:number[]){
 if(file.size>4000000)throw Error('Choose a spreadsheet under 4 MB.')
 const data=new Uint8Array(await file.arrayBuffer())
 const rows=/\.xlsx$/i.test(file.name)?xlsx(data,sheet,available):csv(strFromU8(data).replace(/^\uFEFF/,''))
 if(rows.length<2||!rows[0].length)throw Error('Include headers and at least one row of data in this worksheet or CSV.')
 return rows
}

export function tableRows(text:string){
 const lines=text.split(/\r?\n/).slice(0,2000)
 const i=lines.findIndex((l,n)=>n>0&&l.includes('|')&&/^[:|\s-]+$/.test(l)&&l.includes('--'))
 if(i<1)return []
 const cells=(v:string)=>v.trim().replace(/^\||\|$/g,'').split('|').slice(0,100).map(v=>v.trim())
 const rows=[cells(lines[i-1])]
 for(let j=i+1;j<lines.length&&lines[j].includes('|');j++)rows.push(cells(lines[j]))
 return rows.length>1?rows:[]
}

// Literal inline text prevents user supplied values from becoming spreadsheet formulas.
export function workbook(rows:string[][]){
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 const base='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
 const types='application/vnd.openxmlformats-officedocument.spreadsheetml'
 const link=(name:string,dest:string)=>strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+name+'" Target="'+dest+'"/></Relationships>')
 const content=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((value,j)=>{
   const col=(j>=26?String.fromCharCode(64+Math.floor(j/26)):'')+String.fromCharCode(65+j%26)
   const at='<c r="'+col+(i+1)+'"'
   return /^-?(0|[1-9]\d*)(\.\d+)?$/.test(value)&&value.length<16?at+'><v>'+value+'</v></c>':
      at+' t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>'
 }).join('')+'</row>').join('')
 return zipSync({
   '[Content_Types].xml':strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="'+types+'.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+types+'.worksheet+xml"/></Types>'),
   '_rels/.rels':link('officeDocument','xl/workbook.xml'),
   'xl/workbook.xml':strToU8('<workbook xmlns="'+base+'" xmlns:r="'+rel+'"><sheets><sheet name="X1 Chat" sheetId="1" r:id="rId1"/></sheets></workbook>'),
   'xl/_rels/workbook.xml.rels':link('worksheet','worksheets/sheet1.xml'),
   'xl/worksheets/sheet1.xml':strToU8('<worksheet xmlns="'+base+'"><sheetData>'+content+'</sheetData></worksheet>')
 })
}
