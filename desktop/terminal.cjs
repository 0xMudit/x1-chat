// Only literal, foreground /cmd requests can call this handler. No shell expressions.
const path=require('node:path')
const fs=require('node:fs/promises')
const run=require('node:util').promisify(require('node:child_process').execFile)
const help='Choose a folder with /cmd open, then try /cmd dir, /cmd type notes.txt, /cmd find report, /cmd mkdir drafts or /cmd create notes.txt | First line. Use /cmd close to disconnect. Files stay on this PC. Output is saved in ordinary chats.'
const blocked=/^(?:con|prn|nul|aux|com\d|lpt\d)(?:\.|$)|(?:^|[ _.-])(?:passwords?|credentials?|tokens?|secrets?|private|keys?|env)(?:[ _.-]|$)/i
function parseCommand(raw){
  if(typeof raw!=='string'||raw.length>4200||/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(raw))return
  const match=/^(dir|type|mkdir|create|find)(?: +([a-z0-9][a-z0-9 _.()-]{0,100}))?(?: *\| *(.{1,4000}))?$/i.exec(raw.trim())
  if(!match)return
  const op=match[1].toLowerCase(),name=(match[2]||'').trim()
  if(name.endsWith('.')||blocked.test(name)||name.includes('..')||(op==='dir'?!!name:!name))return
  if((op==='create')!==!!match[3])return
  if(op==='type'&&!/\.(txt|md|json|csv|log|ts|js|py|html|css|yaml|yml)$/i.test(name))return
  if(op==='create'&&!/\.(txt|md|csv)$/i.test(name))return
  return {op,name,text:match[3]}
}
async function execute(root,cmd,confirm,dir=async cwd=>{
  const shell=path.join(process.env.SystemRoot,'System32','cmd.exe')
  // No user text in this command. /d disables shell startup scripts.
  const {stdout}=await run(shell,['/d','/u','/c','dir /b /a:-h-s'],{cwd,windowsHide:true,encoding:'buffer',timeout:8000,maxBuffer:1048576})
  return stdout.toString('utf16le')
}){
  if(await fs.realpath(root)!==root)throw Error()
  const {op,name,text}=cmd
  const file=path.join(root,name)
  if(op==='dir'||op==='find'){
    const rows=(await dir(root)).split(/\r?\n/).filter(s=>s&&!blocked.test(s)&&!s.startsWith('.')&&s.toLowerCase().includes(name.toLowerCase()))
    return rows.slice(0,120).join('\n')||'No matching files.'
  }
  if(op==='type'){
    const s=await fs.lstat(file)
    if(!s.isFile()||s.nlink!==1||s.size>65536 || await fs.realpath(file)!==file)throw Error()
    const body=await fs.readFile(file,'utf8')
    if(body.includes('\0'))throw Error()
    return body||'(empty file)'
  }
  if(!await confirm(file,text))return 'Cancelled. No changes made.'
  if(await fs.realpath(root)!==root)throw Error()
  if(op==='mkdir')await fs.mkdir(file)
  else if(op==='create')await fs.writeFile(file,text,{flag:'wx'})
  else throw Error()
  return 'Created '+name+'.'
}
function attach(register,win,dialog){
  let folder,busy=false
  register('terminal',async raw=>{
    if(busy||!win.isFocused())return 'Return to X1 Chat and finish the current command first.'
    busy=true
    try{
      if(raw==='close'){folder=undefined;return 'Folder disconnected.'}
      if(raw==='open'){
        const pick=await require('electron').dialog.showOpenDialog(win,{title:'Choose a folder for X1 terminal commands',properties:['openDirectory']})
        if(pick.canceled)return 'No new folder selected.'
        const actual=await fs.realpath(pick.filePaths[0])
        if(!/^[A-Z]:\\/i.test(actual)||actual.length<=3)return 'Choose a local subfolder.'
        folder=actual
        return 'Connected to '+path.basename(folder)+'.\n'+help
      }
      const cmd=parseCommand(raw)
      if(!cmd||!folder)return help
      const output=await execute(folder,cmd,async(file,text)=>{
        const r=await dialog.showMessageBox(win,{title:'X1 Chat · Terminal',message:text?'Create this file?':'Create this folder?',detail:file+(text?'\n\n'+text:''),buttons:['Cancel','Create']})
        return r.response===1&&!win.isDestroyed()
      })
      const clean=output.slice(0,6000).replaceAll('~~~','~ ~ ~')
      return '~~~text\n'+clean+(output.length>6000?'\n… Output shortened.':'')+'\n~~~'
    }catch(e){return e.code==='EEXIST'?'Already exists. Nothing was overwritten.':'Could not complete the command. Check the selected folder and choose a small, regular text file.'}
    finally{busy=false}
  })
}
module.exports={parseCommand,execute,attach}
