import { spawn } from 'node:child_process'
import { getFfmpegPath } from './locate'

/** Один кадр в указанной точке → JPEG data URL (для медиатеки и таймлайна). */
export function getThumbnail(filePath: string, atSec: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const args = [
      '-hide_banner',
      '-loglevel',
      'error',
      '-ss',
      Math.max(0, atSec).toFixed(3),
      '-i',
      filePath,
      '-frames:v',
      '1',
      '-vf',
      'scale=320:-2',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      'pipe:1',
    ]
    const child = spawn(getFfmpegPath(), args, { windowsHide: true })
    const chunks: Buffer[] = []
    let err = ''
    child.stdout.on('data', (d: Buffer) => chunks.push(d))
    child.stderr.on('data', (d: Buffer) => (err += d.toString()))
    child.on('error', reject)
    child.on('close', (code) => {
      if (code !== 0 || chunks.length === 0) {
        reject(new Error(`Не удалось получить кадр: ${err || `код ${code}`}`))
        return
      }
      resolve(`data:image/jpeg;base64,${Buffer.concat(chunks).toString('base64')}`)
    })
  })
}
