const {contextBridge, ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('quickSelection',{
  read:()=>ipcRenderer.invoke('x1-quick-selection')
})
