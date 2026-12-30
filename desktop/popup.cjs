// Keep privileged decisions out of the chat renderer. Each window can answer only its own request.
const {join}=require('node:path')
const {BrowserWindow,nativeTheme,screen}=require('electron')
let tail=Promise.resolve()
function showMessageBox(parent,options){
  const run=()=>present(parent,options).catch(err=>{console.warn('[x1] Could not open review window',err.name);return {response:0}})
  const next=tail.then(run,run)
  tail=next
  return next
}

function present(parent,{title,message,detail,note,buttons=['OK'],type}){
  return new Promise(resolve=>{
    if(parent?.isDestroyed())return resolve({response:0})
    const kind=type==='error'?'error':buttons.length===1?'info':
      /^(remove|delete|discard)/i.test(buttons[1])?'danger':'question'
    const spec={kind,label:title || 'X1 Chat',title:message,detail,note,buttons}
    const display=parent?screen.getDisplayMatching(parent.getBounds()):screen.getPrimaryDisplay()
    const maxHeight=Math.max(220,display.workAreaSize.height-70)
    const win=new BrowserWindow({
      ...(parent ? {parent,modal:true} : {}),show:false,title:title||'X1 Chat',
      width:Math.min(480,display.workAreaSize.width-24),height:Math.min(510,maxHeight),
      frame:false,resizable:true,minimizable:false,maximizable:false,backgroundColor:'#252528',
      webPreferences:{preload:join(__dirname,'popup-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:false}
    })
    const wc=win.webContents
    let response=0,ready=false
    const close=()=>{if(!win.isDestroyed())win.destroy()}
    const timer=setTimeout(close,12000)
    parent?.once('closed',close)
    win.once('closed',()=>{
      clearTimeout(timer)
      parent?.removeListener('closed',close)
      resolve({response})
    })
    wc.setWindowOpenHandler(()=>({action:'deny'}))
    wc.on('will-navigate',e=>e.preventDefault())
    wc.once('render-process-gone',close)
    wc.ipc.handle('review:read',e=>{
      if(e.senderFrame!==wc.mainFrame)throw Error('Invalid frame')
      return {spec,light:!nativeTheme.shouldUseDarkColors}
    })
    wc.ipc.on('review:ready',(e,height)=>{
      if(ready||e.senderFrame!==wc.mainFrame||!Number.isFinite(height))return
      clearTimeout(timer)
      win.setSize(win.getSize()[0],Math.min(maxHeight,Math.max(220,Math.ceil(height)+4)))
      win.setResizable(false)
      win.center()
      ready=true
      win.show()
      // A hidden Windows launch can consume the first top-level show request.
      if(!win.isVisible()){win.hide();win.show()}
    })
    wc.ipc.on('review:answer',(e,index)=>{
      if(e.senderFrame!==wc.mainFrame)return
      if(ready && win.isFocused() && Number.isInteger(index) && index>=0 && index<buttons.length)response=index
      close()
    })
    win.loadFile(join(__dirname,'popup.html')).catch(close)
  })
}
module.exports={showMessageBox}
