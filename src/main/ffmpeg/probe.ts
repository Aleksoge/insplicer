import { spawn } from 'node:child_process'
import { getFfprobePath } from './locate'
import type { MediaMeta } from '../../shared/types'

interface FfStream {
  codec_type?: string
  codec_name?: string
  width?: number
  height?: number
  avg_frame_rate?: string
  r_frame_rate?: string
  duration?: string
}

export interface FfprobeJson {
  streams?: FfStream[]
  format?: { duration?: string }
}

export function parseFps(rate: string | undefined): number {
  if (!rate) return 0
  const [n, d] = rate.split('/').map(Number)
  if (!d || !Number.isFinite(n / d)) return 0
  return Math.round((n / d) * 1000) / 1000
}

export function parseProbeJson(json: FfprobeJson): MediaMeta {
  const video = json.streams?.find((s) => s.codec_type === 'video')
  const audio = json.streams?.find((s) => s.codec_type === 'audio')
  const duration = Number(json.format?.duration ?? video?.duration ?? 0)
  return {
    durationSec: Number.isFinite(duration) ? duration : 0,
    width: Number(video?.width ?? 0),
    height: Number(video?.height ?? 0),
    fps: parseFps(video?.avg_frame_rate ?? video?.r_frame_rate),
    hasAudio: Boolean(audio),
    codec: String(video?.codec_name ?? ''),
  }
}

export function probeFile(filePath: string): Promise<MediaMeta> {
  return new Promise((resolve, reject) => {
    const args = ['-v', 'quiet', '-print_format', 'json', '-show_streams', '-show_format', filePath]
    const child = spawn(getFfprobePath(), args, { windowsHide: true })
    let out = ''
    let err = ''
    child.stdout.on('data', (d: Buffer) => (out += d.toString()))
    child.stderr.on('data', (d: Buffer) => (err += d.toString()))
    child.on('error', reject)
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`ffprobe завершился с кодом ${code}: ${err}`))
        return
      }
      try {
        resolve(parseProbeJson(JSON.parse(out) as FfprobeJson))
      } catch {
        reject(new Error('Не удалось разобрать вывод ffprobe'))
      }
    })
  })
}
