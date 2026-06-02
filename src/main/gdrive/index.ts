import { mkdtempSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { storeGet, storeSet } from '../store'
import { runExport } from '../ffmpeg/export'
import { encryptSecret, decryptSecret } from './secure'
import { signInLoopback, refreshTokens } from './oauth'
import { ensureFolder, uploadFile, shareAnyone, getWebViewLink } from './drive'
import type { ExportRequest, ExportProgress } from '../../shared/types'

const FOLDER_NAME = 'Majestic RP'

export interface DriveStatus {
  configured: boolean
  signedIn: boolean
  email?: string
}
export type DriveUploadResult = { ok: true; link: string } | { ok: false; error: string }

let cachedAccess: { token: string; expiresAt: number } | null = null

function creds(): { clientId: string; clientSecret: string } {
  return {
    clientId: decryptSecret(storeGet<string>('gdrive.clientId')),
    clientSecret: decryptSecret(storeGet<string>('gdrive.clientSecret')),
  }
}

export function setCredentials(clientId: string, clientSecret: string): void {
  storeSet('gdrive.clientId', encryptSecret(clientId.trim()))
  storeSet('gdrive.clientSecret', encryptSecret(clientSecret.trim()))
}

export function getStatus(): DriveStatus {
  const { clientId, clientSecret } = creds()
  return {
    configured: Boolean(clientId && clientSecret),
    signedIn: Boolean(storeGet<string>('gdrive.refreshToken')),
    email: storeGet<string>('gdrive.email') || undefined,
  }
}

export async function signIn(): Promise<{ ok: boolean; email?: string; error?: string }> {
  const { clientId, clientSecret } = creds()
  if (!clientId || !clientSecret) return { ok: false, error: 'Не заданы Client ID / Client Secret' }
  try {
    const t = await signInLoopback(clientId, clientSecret)
    if (!t.refreshToken) {
      return {
        ok: false,
        error:
          'Google не вернул refresh token. Отзовите доступ Insplicer в настройках Google-аккаунта и войдите снова.',
      }
    }
    storeSet('gdrive.refreshToken', encryptSecret(t.refreshToken))
    if (t.email) storeSet('gdrive.email', t.email)
    cachedAccess = { token: t.accessToken, expiresAt: t.expiresAt }
    return { ok: true, email: t.email }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

export function signOut(): void {
  storeSet('gdrive.refreshToken', '')
  storeSet('gdrive.email', '')
  cachedAccess = null
}

async function accessToken(): Promise<string> {
  if (cachedAccess && cachedAccess.expiresAt > Date.now() + 60_000) return cachedAccess.token
  const { clientId, clientSecret } = creds()
  const rt = decryptSecret(storeGet<string>('gdrive.refreshToken'))
  if (!clientId || !clientSecret || !rt) throw new Error('Нет авторизации Google — войдите заново')
  const t = await refreshTokens(clientId, clientSecret, rt)
  cachedAccess = { token: t.accessToken, expiresAt: t.expiresAt }
  return t.accessToken
}

function driveFileName(req: ExportRequest): string {
  const base = req.outPath.split(/[\\/]/).pop() || 'video.mp4'
  return base.toLowerCase().endsWith('.mp4') ? base : `${base}.mp4`
}

/** Экспорт во временный MP4 → загрузка в «Majestic RP» → публичный доступ → ссылка. */
export async function uploadExport(
  req: ExportRequest,
  onProgress: (p: ExportProgress) => void,
  signal: AbortSignal,
): Promise<DriveUploadResult> {
  const dir = mkdtempSync(join(tmpdir(), 'insplicer-gd-'))
  const tmp = join(dir, 'video.mp4')
  try {
    const exported = await runExport(
      { ...req, outPath: tmp },
      (p) => onProgress({ ratio: p.ratio * 0.5, phase: 'encode' }),
      signal,
    )
    if (!exported.ok) return exported
    if (signal.aborted) return { ok: false, error: 'Отменено' }

    const token = await accessToken()
    onProgress({ ratio: 0.5, phase: 'upload' })

    const folderId = storeGet<string>('gdrive.folderId') || (await ensureFolder(token, FOLDER_NAME))
    storeSet('gdrive.folderId', folderId)

    const fileId = await uploadFile(
      token,
      folderId,
      tmp,
      driveFileName(req),
      (r) => onProgress({ ratio: 0.5 + r * 0.5, phase: 'upload' }),
      signal,
    )
    await shareAnyone(token, fileId)
    const link = await getWebViewLink(token, fileId)
    onProgress({ ratio: 1, phase: 'upload' })
    return { ok: true, link }
  } catch (e) {
    if (signal.aborted) return { ok: false, error: 'Отменено' }
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  } finally {
    try {
      await rm(dir, { recursive: true, force: true })
    } catch {
      /* temp cleanup best-effort */
    }
  }
}
