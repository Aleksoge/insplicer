import { dialog, BrowserWindow } from 'electron'

const VIDEO_EXT = ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'ts', 'mpg', 'mpeg', 'wmv', 'flv', '3gp']

export async function openFiles(): Promise<string[]> {
  const win = BrowserWindow.getFocusedWindow()
  const filters = [{ name: 'Видео', extensions: VIDEO_EXT }]
  const result = win
    ? await dialog.showOpenDialog(win, {
        title: 'Добавить видео',
        properties: ['openFile', 'multiSelections'],
        filters,
      })
    : await dialog.showOpenDialog({
        title: 'Добавить видео',
        properties: ['openFile', 'multiSelections'],
        filters,
      })
  return result.canceled ? [] : result.filePaths
}

export async function saveFile(defaultName: string): Promise<string | null> {
  const win = BrowserWindow.getFocusedWindow()
  const filters = [{ name: 'MP4', extensions: ['mp4'] }]
  const result = win
    ? await dialog.showSaveDialog(win, { title: 'Сохранить видео', defaultPath: defaultName, filters })
    : await dialog.showSaveDialog({ title: 'Сохранить видео', defaultPath: defaultName, filters })
  return result.canceled || !result.filePath ? null : result.filePath
}
