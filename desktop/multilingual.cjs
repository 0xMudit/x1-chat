const path=require('node:path')
const fs=require('node:fs')
const {spawn}=require('node:child_process')
const {download}=require('./model-library.cjs')
const {validFile}=require('./release.cjs')
const pack={repo:'ggerganov/whisper.cpp',revision:'5359861c739e955e79d9a303bcbc70fb988958b1',
  files:[{name:'ggml-base-q5_1.bin',bytes:59707625,sha256:'422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898'}]}
const names={'कैलकुलेटर':'calculator','कैल्कुलेटर':'calculator','नोटपैड':'notepad','नोट पैड':'notepad','क्रोम':'chrome','ब्रेव':'brave','फ़ायरफ़ॉक्स':'firefox','फायरफॉक्स':'firefox','सेटिंग्स':'settings','डाउनलोड्स':'downloads','पेंट':'paint'}
function normalize(text){
  const s=text.trim().replace(/^(?:(?:hey |हे )?(?:yuri|यूरी|युरी)[, ]+|please |कृपया )+/i,'').replace(/[।.!?]+$/,'').trim().toLowerCase()
  const alias=new Map([
    ['डार्क मोड चालू करो','dark mode'],['dark mode chalu karo','dark mode'],['light mode chalu karo','light mode'],
    ['phir se shuru karo','resume task'],['काम जारी रखें','resume task'],['sunna band karo','stop listening'],['सुनना बंद करो','stop listening'],
    ['upar jao','scroll up'],['neeche jao','scroll down'],['स्क्रीन पर क्या है','what is on my screen'],
    ['aaj ki tarikh batao','what is the date'],['samay batao','what time is it'],['abhi kitne baje hain','what time is it'],
    ['पीछे जाओ','go back'],['peeche jao','go back'],['wapas jao','go back'],['आगे जाओ','go forward'],['aage jao','go forward'],
    ['अगला टैब','next tab'],['agla tab','next tab'],['pichla tab','previous tab'],['पिछला टैब','previous tab'],
    ['नीचे स्क्रॉल करो','scroll down'],['neeche scroll karo','scroll down'],['upar scroll karo','scroll up'],['ऊपर स्क्रॉल करो','scroll up'],
    ['dark mode lagao','dark mode'],['डार्क मोड लगाओ','dark mode'],['light mode lagao','light mode'],['लाइट मोड लगाओ','light mode'],
    ['kaam jaari rakho','resume task'],['काम जारी रखो','resume task'],['स्क्रीन पढ़ो','read my screen'],['screen padho','read my screen']
  ])
  if(alias.has(s))return alias.get(s)
  const open=s.match(/^(.+?)\s+(?:खोलो|खोल दो|खोलिए|kholo|khol do|(?:open|ओपन) (?:करो|karo))$/u)
  if(open){
    const name=names[open[1]]||open[1]
    if(['calculator','notepad','chrome','brave','firefox','settings','downloads','paint'].includes(name))return 'open '+name
  }
  if(/^(?:समय बताओ|कितने बजे हैं|टाइम बताओ|time batao|kitne baje hain)$/.test(s))return 'what time is it'
  if(/^(?:आज की तारीख|तारीख बताओ|date batao)$/.test(s))return 'what is the date'
  if(/^(?:रुक जाओ|रुको|बस करो|ruk jao|ruko)$/.test(s))return 'stop'
  const research=s.match(/^(.+?) (?:पर रिसर्च करो|par research karo|ke bare mein research karo)$/)
  if(research)return 'Deep research on '+research[1]
  const note=text.trim().match(/^(?:नोट लिखो|note likho|note bana do)\s+(.+)$/i)
  if(note)return 'Take a note: '+note[1]
  const search=s.match(/^(?:गूगल|google) (?:पर|पे|par|pe) (.+) (?:सर्च करो|खोजो|search karo)$/)
  return search?'Search Google for '+search[1]:text
}
function wave(pcm){
  const h=Buffer.alloc(44)
  h.write('RIFF');h.writeUInt32LE(pcm.length+36,4);h.write('WAVEfmt ',8)
  h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22)
  h.writeUInt32LE(16000,24);h.writeUInt32LE(32000,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34)
  h.write('data',36);h.writeUInt32LE(pcm.length,40)
  return Buffer.concat([h,pcm])
}
function transcribe(runtime,file,lang,audio,signal,dictate=false){
  return new Promise((resolve,reject)=>{
    const cwd=path.join(runtime,'speech')
    const child=spawn(path.join(cwd,'whisper-cli.exe'),['-m',file,'-f','-','-otxt','-of','-','-l',lang==='hi'?'hi':'auto','-nt','-np','-ng','-t','3'],
      {cwd,windowsHide:true,timeout:60000,signal,stdio:['pipe','pipe','ignore']})
    let text=''
    child.stdin.on('error',()=>{})
    child.stdout.setEncoding('utf8')
    child.stdout.on('data',s=>{text=(text+s).slice(0,2000)})
    child.on('error',reject)
    child.on('close',code=>{
      if(code!==0)return reject(Error('Voice pack unavailable'))
      const words=text.trim().replace(/\s+/g,' ')
      resolve(!words||/^\[.*\]$/.test(words)?{silence:true}:{text:dictate?words:normalize(words),review:true})
    })
    child.stdin.end(audio)
  })
}
function attach({app,win,register,speech}){
  const root=app.getPath('userData'),dir=path.join(root,'voice'),file=path.join(dir,pack.files[0].name)
  const pref=path.join(root,'voice-language.txt')
  const runtime=app.isPackaged?path.join(process.resourcesPath,'engine'):path.join(__dirname,'..','runtime','win-x64')
  let language='en',busy=false
  try{const saved=fs.readFileSync(pref,'utf8');if(['hi','mixed'].includes(saved)&&fs.existsSync(file))language=saved}catch{}
  const stop=new AbortController()
  win.once('closed',()=>stop.abort())
  register('language',async value=>{
    if(!value)return {language}
    if(!win.isFocused()||busy||!['en','hi','mixed'].includes(value))return {language,error:'Focus X1 Chat and try again.'}
    busy=true
    try{
      if(value!=='en')await download(dir,pack,{signal:stop.signal,progress:(n,total)=>{
        if(!win.isDestroyed())win.webContents.send('yuri:voice-download',Math.floor(n*100/total))
      }})
      await fs.promises.writeFile(pref,value)
      language=value
      return {language}
    }catch{return {language,error:'Could not install the voice pack. Retry to resume.'}}
    finally{busy=false}
  })
  return (request,ready)=>{
    if(language==='en'||!['listen','hold'].includes(request.mode))return speech(request,ready)
    const controller=new AbortController()
    const mode=language
    const task=speech({...request,pcm:true},ready)
    return {release:task.release,cancel(){controller.abort();task.cancel()},done:task.done.then(async r=>{
      if(!r.pcm)return r
      if(!await validFile(file,pack.files[0]))return {error:'Reinstall the language pack in Settings.'}
      return transcribe(runtime,file,mode,wave(Buffer.from(r.pcm,'base64')),controller.signal,request.dictate===true)
    })}
  }
}
module.exports={attach,normalize,transcribe,wave,pack}
