const {ipcRenderer}=require('electron')
window.addEventListener('DOMContentLoaded',()=>{
  const $=id=>document.getElementById(id)
  $('stop').onclick=()=>ipcRenderer.send('yuri:dock','stop')
  $('show').onclick=()=>ipcRenderer.send('yuri:dock','show')
  $('voice').onclick=()=>ipcRenderer.send('yuri:dock','voice')
  $('ask').onsubmit=e=>{
    e.preventDefault()
    const text=$('prompt').value.trim()
    if(text && !$('send').disabled){
      ipcRenderer.send('yuri:dock','prompt',text)
      $('prompt').value=''
    }
  }
  ipcRenderer.on('yuri:status',(_,state)=>{
    $('title').textContent=state.title
    $('voice').textContent=state.live?'Pause voice':'Start voice'
    $('voice').disabled=state.busy
    $('send').disabled=state.busy
    $('status').textContent=state.status
    $('status').title=state.status
    $('panel').hidden=!state.expanded
  })
})
