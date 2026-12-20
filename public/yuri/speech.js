// Local English speech worker. No prompt or generated audio leaves the device.
const native=typeof process!=='undefined'&&process.versions?.node
if(!native){
 importScripts('/offline/ort.wasm.min.js')
 self.ort.env.wasm.wasmPaths=location.origin+'/offline/'
 self.ort.env.wasm.numThreads=1
}
const runtime=native?require('onnxruntime-node'):self.ort
const phones={AA:'ɑ',AE:'æ',AH:'ʌ',AO:'ɔ',AW:'W',AY:'I',B:'b',CH:'ʧ',D:'d',DH:'ð',EH:'ɛ',ER:'ɜɹ',EY:'A',F:'f',G:'ɡ',HH:'h',IH:'ɪ',IY:'i',JH:'ʤ',K:'k',L:'l',M:'m',N:'n',NG:'ŋ',OW:'O',OY:'Y',P:'p',R:'ɹ',S:'s',SH:'ʃ',T:'t',TH:'θ',UH:'ʊ',UW:'u',V:'v',W:'w',Y:'j',Z:'z',ZH:'ʒ'}
const special={yuri:'jˈʊɹi',x1:'ˌɛks wˈʌn',ai:'ˌA ˈI',pc:'pˌi sˈi',pdf:'pˌi dˌi ˈɛf',windows:'wˈɪndOz',hello:'həlˈO',the:'ðə',a:'ə',i:'ˈI',to:'tə',for:'fɚ',and:'ænd',your:'jɔɹ'}
const digits='zero one two three four five six seven eight nine'.split(' ')
const small=digits.concat('ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '))
function numeric(x){
 const n=Number(x)
 if(n>=10000||/^0./.test(x))return [...x].map(v=>digits[+v]).join(' ')
 if(n<20)return small[n]
 const base=n<100?10:n<1000?100:1000
 return (n<100?'_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')[Math.floor(n/10)]:numeric(String(Math.floor(n/base)))+(base===100?' hundred':' thousand'))+(n%base?' '+numeric(String(n%base)):'')
}
function pronounce(word,dict){
 if(Object.hasOwn(special,word))return special[word]
 if(!Object.hasOwn(dict,word))return [...word].map(c=>phones[c.toUpperCase()]||({a:'æ',e:'ɛ',i:'ɪ',o:'ɑ',u:'ʌ',c:'k',x:'ks',q:'k'})[c]||'').join('')
 return dict[word].split(' ').map(p=>{
  if(p==='AH0')return 'ə'
  if(p==='ER0')return 'ɚ'
  return (p.endsWith('1')?'ˈ':p.endsWith('2')?'ˌ':'')+(phones[p.replace(/[0-2]/g,'')]||'')
 }).join('')
}
async function data(name){
 if(native){
  const raw=require('node:zlib').gunzipSync(require('node:fs').readFileSync(require('node:path').join(__dirname,'../offline',name+'.gz')))
  return raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)
 }
 const r=await fetch('/offline/'+name+'.gz')
 if(!r.ok)throw Error(name)
 return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
let ready
async function init(){
 const [model,h,b,d,v]=await Promise.all([data('model_quantized.onnx'),data('af_heart.bin'),data('af_bella.bin'),data('dictionary'),native?require('./vocab.json'):fetch('/yuri/vocab.json').then(r=>r.json())])
 const session=await runtime.InferenceSession.create(new Uint8Array(model),native?{executionProviders:['cpu'],intraOpNumThreads:4}:{executionProviders:['wasm']})
 return {session,heart:new Float32Array(h),bella:new Float32Array(b),dict:JSON.parse(new TextDecoder().decode(d)),v}
}
async function synth(e){
 try{
  const {session,heart,bella,dict,v}=await (ready??=init())
  const {text,speed,mix}=e.data
  const phonemes=text.toLowerCase().replace(/’/g,"'").replace(/x1\b|\d+/g,x=>x==='x1'?x:' '+numeric(x)+' ').match(/x1\b|[a-z]+(?:'[a-z]+)?|[,.!?;:]/g)?.map(w=>/^[a-z]/.test(w)?pronounce(w,dict):w).join(' ').replace(/ ([,.!?;:])/g,'')||''
  const ids=[...phonemes].map(x=>v[x]).filter(Boolean)
  if(!ids.length||ids.length>500)throw Error('Unsupported text')
  const from=(ids.length-1)*256
  const style=heart.slice(from,from+256).map((n,i)=>n*mix+bella[from+i]*(1-mix))
  const result=await session.run({
   input_ids:new runtime.Tensor('int64',BigInt64Array.from([0,...ids,0],BigInt),[1,ids.length+2]),
   style:new runtime.Tensor('float32',style,[1,256]),
   speed:new runtime.Tensor('float32',Float32Array.of(speed),[1])
  })
  const audio=result[session.outputNames[0]].data.slice()
  return {audio}
 }catch(err){return {error:String(err)}}
}

if(native){
 module.exports=synth
 if(process.send)process.on('message',async data=>process.send(await synth({data})))
}else self.onmessage=async e=>{const result=await synth(e);self.postMessage(result,result.audio?[result.audio.buffer]:[])}
