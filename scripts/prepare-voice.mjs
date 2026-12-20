import { dictionary } from 'cmu-pronouncing-dictionary'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {mkdirSync,existsSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
const out='public/offline/'
mkdirSync(out,{recursive:true})
mkdirSync('runtime/voice',{recursive:true})
const base='https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/'
const files=[
 ['onnx/model_quantized.onnx','fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478'],
 ['voices/af_heart.bin','d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b'],
 ['voices/af_bella.bin','f69d836209b78eb8c66e75e3cda491e26ea838a3674257e9d4e5703cbaf55c8b']]
for(const [name,hash] of files){
 const leaf=name.split('/')[1],cache='runtime/voice/'+leaf
 let bytes=existsSync(cache)?readFileSync(cache):null
 for(let i=0;!bytes&&i<3;i++){
   try {
    const res=await fetch(base+name,{signal:AbortSignal.timeout(300000)})
    if(!res.ok)throw Error('Voice file unavailable '+res.status)
    bytes=Buffer.from(await res.arrayBuffer())
   }catch(e){if(i===2)throw e}
 }
 if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('Voice checksum mismatch '+leaf)
 if(!existsSync(cache))writeFileSync(cache,bytes)
 writeFileSync(out+leaf+'.gz',gzipSync(bytes))
}
writeFileSync(out+'dictionary.gz',gzipSync(JSON.stringify(dictionary)))
for(const file of ['ort.wasm.min.js','ort-wasm-simd-threaded.wasm','ort-wasm-simd-threaded.mjs'])copyFileSync('node_modules/onnxruntime-web/dist/'+file,out+file)
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs'])copyFileSync('node_modules/pdfjs-dist/build/'+file,out+file)
console.log('Verified and staged local speech and document support')
