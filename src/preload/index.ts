import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { Api, ExportProgress } from '../shared/types'

const api: Api = {
  openFiles: () => ipcRenderer.invoke('openFiles'),
  probe: (filePath) => ipcRenderer.invoke('probe', filePath),
  getThumbnail: (filePath, atSec) => ipcRenderer.invoke('getThumbnail', filePath, atSec),
  pathForFile: (file) => webUtils.getPathForFile(file),
  saveDialog: (defaultName) => ipcRenderer.invoke('saveDialog', defaultName),
  exportVideo: (req) => ipcRenderer.invoke('exportVideo', req),
  onExportProgress: (cb) => {
    const handler = (_e: unknown, p: ExportProgress): void => cb(p)
    ipcRenderer.on('export:progress', handler)
    return () => ipcRenderer.removeListener('export:progress', handler)
  },
  cancelExport: () => ipcRenderer.send('cancelExport'),
  storeGet: (key) => ipcRenderer.invoke('storeGet', key),
  storeSet: (key, value) => ipcRenderer.invoke('storeSet', key, value),
  showInFolder: (p) => ipcRenderer.invoke('showInFolder', p),
  onMenu: (cb) => {
    const handler = (_e: unknown, action: string): void => cb(action)
    ipcRenderer.on('menu', handler)
    return () => ipcRenderer.removeListener('menu', handler)
  },
  gdriveStatus: () => ipcRenderer.invoke('gdriveStatus'),
  gdriveSetCredentials: (clientId, clientSecret) =>
    ipcRenderer.invoke('gdriveSetCredentials', clientId, clientSecret),
  gdriveSignIn: () => ipcRenderer.invoke('gdriveSignIn'),
  gdriveSignOut: () => ipcRenderer.invoke('gdriveSignOut'),
  gdriveUpload: (req) => ipcRenderer.invoke('gdriveUpload', req),
}

contextBridge.exposeInMainWorld('api', api)
