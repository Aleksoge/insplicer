import { getFfmpegPath } from './locate'
import { runFfmpeg } from './run'
import type { ExportProgress, ExportRequest, ExportResult } from '../../shared/types'

/**
 * Один проход ffmpeg: каждый клип точно обрезается (-ss/-t), нормализуется к холсту
 * (scale+pad+fps+format) и склеивается фильтром concat. Немые клипы получают тишину.
 */
export function buildExportArgs(req: ExportRequest): string[] {
  const { canvas, segments, quality, outPath } = req
  const W = canvas.width
  const H = canvas.height
  const FPS = canvas.fps
  const args: string[] = ['-hide_banner', '-y']

  for (const s of segments) {
    const dur = Math.max(0, s.outSec - s.inSec)
    args.push('-ss', s.inSec.toFixed(3), '-t', dur.toFixed(3), '-i', s.filePath)
  }

  const anullIndex = new Map<number, number>()
  let nextInput = segments.length
  segments.forEach((s, i) => {
    if (!s.hasAudio) {
      const dur = Math.max(0, s.outSec - s.inSec)
      args.push('-f', 'lavfi', '-t', dur.toFixed(3), '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000')
      anullIndex.set(i, nextInput++)
    }
  })

  const parts: string[] = []
  const concat: string[] = []
  segments.forEach((s, i) => {
    parts.push(
      `[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,` +
        `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${FPS},format=yuv420p[v${i}]`,
    )
    const aSrc = s.hasAudio ? `${i}:a` : `${anullIndex.get(i)}:a`
    parts.push(
      `[${aSrc}]aresample=async=1:first_pts=0,` +
        `aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[a${i}]`,
    )
    concat.push(`[v${i}][a${i}]`)
  })
  parts.push(`${concat.join('')}concat=n=${segments.length}:v=1:a=1[v][a]`)

  args.push('-filter_complex', parts.join(';'))
  args.push('-map', '[v]', '-map', '[a]')
  args.push('-c:v', 'libx264', '-crf', String(quality.crf), '-preset', quality.preset, '-pix_fmt', 'yuv420p')
  args.push('-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart')
  args.push('-progress', 'pipe:1')
  args.push(outPath)
  return args
}

export async function runExport(
  req: ExportRequest,
  onProgress: (p: ExportProgress) => void,
  signal: AbortSignal,
): Promise<ExportResult> {
  const total = req.segments.reduce((sum, c) => sum + Math.max(0, c.outSec - c.inSec), 0)
  if (req.segments.length === 0 || total <= 0) {
    return { ok: false, error: 'Нет клипов для экспорта' }
  }

  const args = buildExportArgs(req)
  const started = Date.now()
  try {
    const res = await runFfmpeg(getFfmpegPath(), args, {
      signal,
      onProgress: (sec) => {
        const ratio = Math.min(1, sec / total)
        const elapsed = (Date.now() - started) / 1000
        const etaSec = ratio > 0.01 ? Math.max(0, elapsed / ratio - elapsed) : undefined
        onProgress({ ratio, etaSec })
      },
    })
    if (signal.aborted) return { ok: false, error: 'Экспорт отменён' }
    if (res.code !== 0) return { ok: false, error: tail(res.stderr) }
    onProgress({ ratio: 1 })
    return { ok: true }
  } catch (e) {
    if (signal.aborted) return { ok: false, error: 'Экспорт отменён' }
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

function tail(s: string): string {
  const lines = s.trim().split(/\r?\n/)
  return lines.slice(-6).join('\n') || 'Неизвестная ошибка ffmpeg'
}
