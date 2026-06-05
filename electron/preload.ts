import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('api', {
  contacts: {
    getAll: () => ipcRenderer.invoke('contacts:getAll'),
    create: (c: any) => ipcRenderer.invoke('contacts:create', c),
    update: (c: any) => ipcRenderer.invoke('contacts:update', c),
    delete: (id: number) => ipcRenderer.invoke('contacts:delete', id),
    bulkInsert: (rows: any[]) => ipcRenderer.invoke('contacts:bulkInsert', rows),
  },
  dialog: {
    openFile: () => ipcRenderer.invoke('dialog:openFile'),
  },
})
