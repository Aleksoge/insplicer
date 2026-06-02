import ffmpegStatic from 'ffmpeg-static'
import ffprobeStatic from 'ffprobe-static'

/** В упакованном приложении бинарь распакован рядом с asar. */
export function unpacked(p: string): string {
  return p.replace('app.asar', 'app.asar.unpacked')
}

export function resolveBinary(opts: {
  envPath?: string | undefined
  staticPath?: string | null
  fallback: string
}): string {
  if (opts.envPath && opts.envPath.trim()) return opts.envPath
  if (opts.staticPath) return unpacked(opts.staticPath)
  return opts.fallback
}

export function getFfmpegPath(): string {
  return resolveBinary({
    envPath: process.env['INSPLICER_FFMPEG_PATH'],
    staticPath: ffmpegStatic,
    fallback: 'ffmpeg',
  })
}

export function getFfprobePath(): string {
  return resolveBinary({
    envPath: process.env['INSPLICER_FFPROBE_PATH'],
    staticPath: ffprobeStatic.path,
    fallback: 'ffprobe',
  })
}
