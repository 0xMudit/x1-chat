const {join} = require('node:path')
const {statSync} = require('node:fs')
const {spawn} = require('node:child_process')

// Executable names and arguments never come from a prompt or page.
const browsers = [
  ['Firefox','Mozilla Firefox/firefox.exe'],
  ['Brave','BraveSoftware/Brave-Browser/Application/brave.exe'],
  ['Chrome','Google/Chrome/Application/chrome.exe']
]
function installed(env=process.env, exists=file=>statSync(file,{throwIfNoEntry:false})?.isFile()){
  const roots=[env.ProgramW6432,env.ProgramFiles,env['ProgramFiles(x86)'],env.LOCALAPPDATA,
    env.LOCALAPPDATA&&join(env.LOCALAPPDATA,'Programs')].filter(Boolean)
  return browsers.flatMap(([name,relative])=>{
    const file=Array.from(new Set(roots),root=>join(root,relative)).find(f=>{try{return exists(f)}catch{return false}})
    return file?[{name,file}]:[]
  })
}

function destination(value){
  const url=new URL(value)
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.href.length>8000)
    throw Error('Choose a regular web link.')
  return url.href
}

async function choose(win,dialog,request,available=installed()){
  const choices=request.browser?available.filter(x=>x.name===request.browser):available
  if(!choices.length)throw Error(request.browser?
    'Could not find '+request.browser+' in a standard installation folder. Choose an installed browser.':
    'Install Firefox, Brave or Chrome in a standard Windows folder to use browser actions.')
  const {response}=await dialog.showMessageBox(win,{
    title:'X1 Chat · Choose a browser',type:'question',buttons:['Cancel',...choices.map(x=>x.name)],
    defaultId:0,cancelId:0,noLink:true,
    message:request.launch?'Open '+request.browser+'?':request.notes?'Search Google, query Wikipedia and save notes to Downloads?':
      request.topic?'Send this search to Google?':'Open this link?',
    detail:request.launch?'Launch this browser without sending a search.':request.topic?
      request.topic+(request.notes?'\n\nX1 sends the topic to Google and English Wikipedia. The local model drafts a text file with Wikipedia links.':''):
      destination(request.url)
  })
  return choices[response-1]
}

function launch(browser,url,run=spawn){
  const args=url?[destination(url)]:[]
  return new Promise((resolve,reject)=>{
    const child=run(browser.file,args,{stdio:'ignore',detached:true,shell:false})
    child.once('error',reject)
    child.once('spawn',()=>{child.unref();resolve()})
  })
}

async function link(win,dialog,url){
  try{
    const browser=await choose(win,dialog,{url})
    if(browser&&!win.isDestroyed())await launch(browser,url)
  }catch{
    if(!win.isDestroyed())await dialog.showMessageBox(win,{message:'Could not open this link. Use a regular web address and install Firefox, Brave or Chrome in a standard Windows folder.'})
  }
}
module.exports={installed,destination,choose,launch,link}
