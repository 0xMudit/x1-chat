// Text extraction only. Do not execute document actions, render links or load remote assets.
import * as pdf from '/offline/pdf.min.mjs'
// PDF.js normally spins up a worker. We already run inside a dedicated worker.
// Load its handler locally without attaching the internal protocol to our port.
self.onmessage=async({data})=>{
 try{
self.window={}
try{self.pdfjsWorker=await import('/offline/pdf.worker.min.mjs')}finally{delete self.window}

  const doc=await pdf.getDocument({data,isEvalSupported:false,useSystemFonts:false,disableFontFace:true,stopAtErrors:true}).promise
  if(doc.numPages>300)throw Error('Choose a PDF with up to 300 pages.')
  const pages=[]
  let size=0
  for(let i=1;i<=doc.numPages;i++){
    const p=await doc.getPage(i),contents=await p.getTextContent()
    const text=contents.items.map(item=>item.str||'').join(' ').replace(/\s+/g,' ').trim()
    size+=text.length
    if(size>2000000)throw Error('The extracted text exceeds 2,000,000 characters.')
    pages.push(text);p.cleanup()
  }
  await doc.destroy();self.postMessage({pages})
 }catch(e){self.postMessage({error:e.message})}
}
