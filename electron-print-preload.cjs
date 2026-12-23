const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('gyobookPrint',Object.freeze({
 capabilities:()=>ipcRenderer.invoke('gyobook:print-capabilities'),
 start:(request,proof=false)=>ipcRenderer.invoke('gyobook:print-start',{request,proof}),
 wait:id=>ipcRenderer.invoke('gyobook:print-wait',id),
 cancel:id=>ipcRenderer.invoke('gyobook:print-cancel',id),
 page:(id,index,first=true)=>ipcRenderer.invoke('gyobook:print-page',id,index,first),
 save:(id,name)=>ipcRenderer.invoke('gyobook:print-save',id,name),
 dispose:id=>ipcRenderer.invoke('gyobook:print-dispose',id)
}));
