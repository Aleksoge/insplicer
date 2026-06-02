import { describe, it, expect } from 'vitest'
import { buildExportArgs } from './export'
import type { ExportRequest } from '../../shared/types'

const req: ExportRequest = {
  outPath: 'out.mp4',
  canvas: { width: 1920, height: 1080, fps: 30 },
  quality: { crf: 20, preset: 'medium' },
  segments: [
    { filePath: 'a.mp4', inSec: 1, outSec: 3, hasAudio: true },
    { filePath: 'b.mp4', inSec: 0, outSec: 2, hasAudio: false },
  ],
}

describe('buildExportArgs', () => {
  const s = buildExportArgs(req).join(' ')

  it('обрезает каждый вход через -ss/-t перед -i', () => {
    expect(s).toContain('-ss 1.000 -t 2.000 -i a.mp4')
    expect(s).toContain('-ss 0.000 -t 2.000 -i b.mp4')
  })
  it('добавляет тишину для немого клипа', () => {
    expect(s).toContain('-f lavfi -t 2.000 -i anullsrc=channel_layout=stereo:sample_rate=48000')
  })
  it('немой клип берёт аудио из lavfi-входа (индекс 2)', () => {
    expect(s).toContain('[2:a]aresample')
  })
  it('нормализует и склеивает (concat n=2)', () => {
    expect(s).toContain('scale=1920:1080')
    expect(s).toContain('concat=n=2:v=1:a=1[v][a]')
  })
  it('кодеки, faststart и выходной файл', () => {
    expect(s).toContain('-c:v libx264 -crf 20 -preset medium')
    expect(s).toContain('-c:a aac -b:a 192k -movflags +faststart')
    expect(s.endsWith('out.mp4')).toBe(true)
  })
})
