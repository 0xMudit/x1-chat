const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('review',{
  read:()=>ipcRenderer.invoke('review:read'),
  answer:index=>ipcRenderer.send('review:answer',index),
  ready:height=>ipcRenderer.send('review:ready',height)
})
