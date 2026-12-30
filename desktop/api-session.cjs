const fs = require('node:fs/promises')
const path = require('node:path')

// The renderer receives profile descriptions only. Never fall back to plaintext.
function vault(app, storage) {
  const file = path.join(app.getPath('userData'), 'api-models.enc')
  return {
    async read() {
      let bytes
      try { bytes = await fs.readFile(file) }
      catch (err) { if (err.code==='ENOENT') return []; throw err }
      const {result} = await storage.decryptStringAsync(bytes)
      const profiles = JSON.parse(result)
      if (!Array.isArray(profiles) || profiles.length > 25) throw Error('Invalid profiles')
      return profiles
    },
    async write(items) {
      const saved = items.filter(item=>item.remember)
      if (!saved.length) return fs.rm(file,{force:true})
      if (!await storage.isAsyncEncryptionAvailable()) throw Error('Encryption unavailable')
      const blob = await storage.encryptStringAsync(JSON.stringify(saved))
      await fs.writeFile(file+'.tmp',blob,{mode:0o600})
      await fs.rename(file+'.tmp',file)
    },
  }
}

// Parse complete events, including UTF-8 code points split across packets.
async function readEvents(res, config, onText, signal) {
  const decoder = new TextDecoder()
  let pending='', text='', finished=false, bytes=0, sent=0, last=0
  function emit(force) {
    // Hold any suffix that might be the start of a reflected credential.
    const secret=config.key
    let end=text.length
    if(secret.length>=10){
      if(text.includes(secret))throw Error('Unexpected response')
      if(!force)for(let n=Math.min(secret.length-1,text.length);n>0;n--){
        if(text.endsWith(secret.slice(0,n))){end-=n;break}
      }
    }
    if(end>sent && (force || Date.now()-last>=35)){
      onText(text.slice(sent,end))
      sent=end
      last=Date.now()
    }
  }
  function event(block) {
    const data=block.split(/\r?\n/).filter(s=>s.startsWith('data:')).map(s=>s.slice(5).trimStart()).join('\n').trim()
    if (!data) return
    if(data==='[DONE]'){finished=true;return}
    const msg=JSON.parse(data)
    if(msg.error || ['response.failed','response.incomplete','error'].includes(msg.type))throw Error('Stream error')
    if(['response.completed','message_stop'].includes(msg.type))finished=true
    const part=config.format==='responses'? (msg.type==='response.output_text.delta'?msg.delta:null)
      :config.format==='messages'?msg.delta?.text:msg.choices?.[0]?.delta?.content
    if(typeof part==='string'){
      text+=part
      if(text.length>48000)throw Error('Reply too large')
      emit(false)
    }
  }
  for await(const chunk of res.body){
    signal?.throwIfAborted()
    if((bytes+=chunk.length)>4194304)throw Error('Stream too large')
    pending+=decoder.decode(chunk,{stream:true})
    const blocks=pending.split(/\r?\n\r?\n/)
    pending=blocks.pop()
    for(const block of blocks){event(block);if(finished)break}
    if(finished)break
  }
  if(!finished)event(pending+decoder.decode())
  if(!finished || !text.trim())return {error:'The API stream ended early. Check the reply before retrying.'}
  emit(true)
  return {text}
}
module.exports={vault,readEvents}
