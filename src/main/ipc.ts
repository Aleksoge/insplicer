import { ipcMain, shell } from 'electron'
import { openFiles, saveFile } from './dialogs'
import { probeFile } from './ffmpeg/probe'
import { getThumbnail } from './ffmpeg/thumbnail'
import { runExport } from './ffmpeg/export'
import { storeGet, storeSet } from './store'
import * as gdrive from './gdrive'
import type { ExportProgress, ExportRequest } from '../shared/types'

let exportAbort: AbortController | null = null

export function registerIpc(): void {
  ipcMain.handle('openFiles', () => openFiles())
  ipcMain.handle('probe', (_e, filePath: string) => probeFile(filePath))
  ipcMain.handle('getThumbnail', (_e, filePath: string, atSec: number) => getThumbnail(filePath, atSec))
  ipcMain.handle('saveDialog', (_e, name: string) => saveFile(name))
  ipcMain.handle('showInFolder', (_e, p: string) => {
    shell.showItemInFolder(p)
  })
  ipcMain.handle('storeGet', (_e, key: string) => storeGet(key))
  ipcMain.handle('storeSet', (_e, key: string, value: unknown) => storeSet(key, value))

  ipcMain.handle('exportVideo', async (e, req: ExportRequest) => {
    exportAbort?.abort()
    exportAbort = new AbortController()
    const send = (p: ExportProgress): void => {
      if (!e.sender.isDestroyed()) e.sender.send('export:progress', p)
    }
    const res = await runExport(req, send, exportAbort.signal)
    exportAbort = null
    return res
  })

  ipcMain.handle('gdriveStatus', () => gdrive.getStatus())
  ipcMain.handle('gdriveSetCredentials', (_e, clientId: string, clientSecret: string) =>
    gdrive.setCredentials(clientId, clientSecret),
  )
  ipcMain.handle('gdriveSignIn', () => gdrive.signIn())
  ipcMain.handle('gdriveSignOut', () => gdrive.signOut())
  ipcMain.handle('gdriveUpload', async (e, req: ExportRequest) => {
    exportAbort?.abort()
    exportAbort = new AbortController()
    const send = (p: ExportProgress): void => {
      if (!e.sender.isDestroyed()) e.sender.send('export:progress', p)
    }
    const res = await gdrive.uploadExport(req, send, exportAbort.signal)
    exportAbort = null
    return res
  })

  ipcMain.on('cancelExport', () => {
    exportAbort?.abort()
  })
}
