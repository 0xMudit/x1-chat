import { build } from 'esbuild'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'

// Package only the driver. Browsers remain standard Windows installations.
const dest='desktop-server/app/automation'
mkdirSync(dest,{recursive:true})
const result=await build({
  stdin:{contents:"module.exports=require('puppeteer-core')",resolveDir:process.cwd()},
  outfile:join(dest,'driver.cjs'),bundle:true,platform:'node',target:'node22',
  format:'cjs',metafile:true,legalComments:'eof',logLevel:'error',
  external:['bufferutil','utf-8-validate']
})
const seen=new Set(),notices=[]
for(const input of Object.keys(result.metafile.inputs)){
  const dir=input.match(/^(.+\/node_modules\/|node_modules\/)(?:@[^/]+\/)?[^/]+/)?.[0]
  if(!dir||seen.has(dir))continue
  seen.add(dir)
  const license=['LICENSE','LICENSE.BSD','LICENSE.md','LICENSE.txt','License','LICENSE-MIT','license.md','COPYING'].map(n=>join(dir,n)).find(existsSync)
  const meta=JSON.parse(readFileSync(join(dir,'package.json'),'utf8'))
  notices.push(meta.name+' '+meta.version+' · '+meta.license+'\n'+(license?readFileSync(license,'utf8'):meta.license==='Apache-2.0'?readFileSync('notices/Kokoro-PDFjs-Apache-2.0.txt','utf8'):meta.name==='degenerator'?readFileSync(join(dir,'README.md'),'utf8').split('License\n-------').pop().replaceAll('&lt;','<').replaceAll('&gt;','>'):'See https://www.npmjs.com/package/'+meta.name))
}
writeFileSync(join(dest,'licenses.txt'),notices.join('\n\n'))
console.log('Prepared browser driver and notices for',seen.size,'packages')
