const {ipcRenderer}=require('electron')
window.addEventListener('DOMContentLoaded',()=>{
  const $=id=>document.getElementById(id)
  const prompt=$('prompt')
  let pending=false, editing=false, busy=false, live=false
  function update(){
    $('voice').textContent=live?'Pause voice':'Start voice'
    $('voice').disabled=busy||pending||(!live&&editing)
    $('send').disabled=busy||pending
    prompt.readOnly=pending
    $('tip').textContent=editing&&live?'Listening pauses while you type':'Drag the title to move this panel'
  }
  function draft(){
    const active=!!prompt.value.trim()
    if(active!==editing)ipcRenderer.send('yuri:dock','draft',active)
    editing=active
    update()
  }
  $('stop').onclick=()=>ipcRenderer.send('yuri:dock','stop')
  $('show').onclick=()=>ipcRenderer.send('yuri:dock','show')
  $('voice').onclick=()=>ipcRenderer.send('yuri:dock','voice')
  prompt.addEventListener('input',draft)
  $('ask').onsubmit=e=>{
    e.preventDefault()
    const text=prompt.value.trim()
    if(text && !$('send').disabled){
      pending=true
      update()
      ipcRenderer.send('yuri:dock','prompt',text)
    }
  }
  ipcRenderer.on('yuri:accepted',(_,ok)=>{
    pending=false
    if(ok)prompt.value=''
    draft()
  })
  ipcRenderer.on('yuri:status',(_,state)=>{
    $('title').textContent=state.title
    document.body.dataset.active=state.live||state.busy?'yes':'no'
    live=state.live
    busy=state.busy
    if($('status').textContent!==state.status){
      $('status').textContent=state.status
      $('status').title=state.status
      $('status').scrollTop=0
    }
    $('panel').hidden=!state.expanded
    update()
  })
})
