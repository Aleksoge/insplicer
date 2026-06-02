// Общий контракт между main и renderer. Единственный источник правды для IPC.

export interface MediaMeta {
  durationSec: number
  width: number
  height: number
  fps: number
  hasAudio: boolean
  codec: string
}

export interface MediaItem extends MediaMeta {
  id: string
  filePath: string
  name: string
  thumbUrl: string | null
}

export interface ExportSegment {
  filePath: string
  inSec: number
  outSec: number
  hasAudio: boolean
}

export interface ExportRequest {
  outPath: string
  canvas: { width: number; height: number; fps: number }
  segments: ExportSegment[]
  quality: { crf: number; preset: string }
}

export interface ExportProgress {
  ratio: number
  etaSec?: number
  phase?: 'encode' | 'upload'
}

export type ExportResult = { ok: true } | { ok: false; error: string }

export interface DriveStatus {
  configured: boolean
  signedIn: boolean
  email?: string
}
export type DriveUploadResult = { ok: true; link: string } | { ok: false; error: string }

export interface Api {
  openFiles(): Promise<string[]>
  probe(filePath: string): Promise<MediaMeta>
  getThumbnail(filePath: string, atSec: number): Promise<string>
  pathForFile(file: File): string
  saveDialog(defaultName: string): Promise<string | null>
  exportVideo(req: ExportRequest): Promise<ExportResult>
  onExportProgress(cb: (p: ExportProgress) => void): () => void
  cancelExport(): void
  storeGet<T = unknown>(key: string): Promise<T | undefined>
  storeSet(key: string, value: unknown): Promise<void>
  showInFolder(path: string): Promise<void>
  onMenu(cb: (action: string) => void): () => void
  // Google Drive
  gdriveStatus(): Promise<DriveStatus>
  gdriveSetCredentials(clientId: string, clientSecret: string): Promise<void>
  gdriveSignIn(): Promise<{ ok: boolean; email?: string; error?: string }>
  gdriveSignOut(): Promise<void>
  gdriveUpload(req: ExportRequest): Promise<DriveUploadResult>
}
