const {ipcRenderer}=require('electron')
ipcRenderer.on('dictation:display',(_,{label,text})=>{
 document.querySelector('strong').textContent=label
 const p=document.querySelector('p')
 p.textContent=text||'Ctrl+Alt+Y to stop'
 p.style.fontSize='15px'
 while(p.offsetHeight>135&&parseInt(p.style.fontSize)>10)p.style.fontSize=(parseInt(p.style.fontSize)-1)+'px'
})
