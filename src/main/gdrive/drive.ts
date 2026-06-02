import { statSync } from 'node:fs'
import { open } from 'node:fs/promises'

const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'
const CHUNK = 8 * 1024 * 1024 // 8 МБ

interface DriveFile {
  id: string
}
interface DriveError {
  error?: { message?: string }
}

/** Находит (среди созданных приложением) или создаёт папку с именем name. */
export async function ensureFolder(token: string, name: string): Promise<string> {
  const q = `mimeType='application/vnd.google-apps.folder' and name='${name.replace(/'/g, "\\'")}' and trashed=false`
  const r = await fetch(`${API}/files?spaces=drive&fields=files(id)&q=${encodeURIComponent(q)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const j = (await r.json()) as { files?: DriveFile[] } & DriveError
  if (r.ok && j.files && j.files.length > 0) return j.files[0]!.id

  const cr = await fetch(`${API}/files?fields=id`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder' }),
  })
  const cj = (await cr.json()) as DriveFile & DriveError
  if (!cr.ok) throw new Error(cj.error?.message ?? 'Не удалось создать папку')
  return cj.id
}

/** Резюмируемая загрузка файла по частям с прогрессом. Возвращает fileId. */
export async function uploadFile(
  token: string,
  folderId: string,
  filePath: string,
  name: string,
  onProgress?: (ratio: number) => void,
  signal?: AbortSignal,
): Promise<string> {
  const size = statSync(filePath).size

  const init = await fetch(`${UPLOAD}?uploadType=resumable&fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': 'video/mp4',
      'X-Upload-Content-Length': String(size),
    },
    body: JSON.stringify({ name, parents: [folderId] }),
    signal,
  })
  if (!init.ok) throw new Error('Не удалось начать загрузку: ' + (await init.text()))
  const location = init.headers.get('location')
  if (!location) throw new Error('Google не выдал сессию загрузки')

  const fh = await open(filePath, 'r')
  try {
    let offset = 0
    while (offset < size) {
      const end = Math.min(offset + CHUNK, size)
      const len = end - offset
      const buf = Buffer.alloc(len)
      await fh.read(buf, 0, len, offset)
      const put = await fetch(location, {
        method: 'PUT',
        headers: { 'Content-Range': `bytes ${offset}-${end - 1}/${size}` },
        body: buf,
        signal,
      })
      if (put.status === 308) {
        offset = end
        onProgress?.(end / size)
        continue
      }
      if (put.ok) {
        const j = (await put.json()) as DriveFile
        onProgress?.(1)
        return j.id
      }
      throw new Error('Ошибка загрузки части: ' + put.status + ' ' + (await put.text()))
    }
    throw new Error('Загрузка завершилась без идентификатора файла')
  } finally {
    await fh.close()
  }
}

/** Делает файл доступным всем по ссылке (просмотр). */
export async function shareAnyone(token: string, fileId: string): Promise<void> {
  const r = await fetch(`${API}/files/${fileId}/permissions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'reader', type: 'anyone' }),
  })
  if (!r.ok) throw new Error('Не удалось открыть доступ: ' + (await r.text()))
}

export async function getWebViewLink(token: string, fileId: string): Promise<string> {
  const r = await fetch(`${API}/files/${fileId}?fields=webViewLink`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const j = (await r.json()) as { webViewLink?: string } & DriveError
  if (!r.ok || !j.webViewLink) throw new Error(j.error?.message ?? 'Не удалось получить ссылку')
  return j.webViewLink
}
