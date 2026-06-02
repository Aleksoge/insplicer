import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getFfmpegPath } from './locate'
import { probeFile } from './probe'
import { runExport } from './export'
import type { ExportRequest } from '../../shared/types'

// Реальный прогон ffmpeg: создаём клип, читаем метаданные, склеиваем два обрезка
// (второй принудительно «немой» — проверяем ветку anullsrc в concat).

let work: string
let src: string

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'insplicer-'))
  src = join(work, 'src.mp4')
  const r = spawnSync(
    getFfmpegPath(),
    [
      '-y',
      '-f', 'lavfi', '-i', 'testsrc=duration=2:size=320x240:rate=30',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest',
      src,
    ],
    { encoding: 'utf8' },
  )
  if (r.status !== 0) throw new Error('Не удалось создать тестовый клип: ' + (r.stderr || r.error))
}, 60000)

afterAll(() => {
  try {
    rmSync(work, { recursive: true, force: true })
  } catch {
    /* ignore */
  }
})

describe('ffmpeg интеграция', () => {
  it('probeFile читает корректные метаданные', async () => {
    const meta = await probeFile(src)
    expect(meta.durationSec).toBeGreaterThan(1.8)
    expect(meta.width).toBe(320)
    expect(meta.height).toBe(240)
    expect(meta.hasAudio).toBe(true)
  })

  it('runExport склеивает два обрезка (один немой) в один mp4', async () => {
    const out = join(work, 'out.mp4')
    const req: ExportRequest = {
      outPath: out,
      canvas: { width: 320, height: 240, fps: 30 },
      quality: { crf: 28, preset: 'veryfast' },
      segments: [
        { filePath: src, inSec: 0, outSec: 1, hasAudio: true },
        { filePath: src, inSec: 1, outSec: 2, hasAudio: false },
      ],
    }
    let lastRatio = 0
    const res = await runExport(req, (p) => (lastRatio = p.ratio), new AbortController().signal)
    expect(res).toEqual({ ok: true })
    expect(existsSync(out)).toBe(true)
    const meta = await probeFile(out)
    expect(meta.durationSec).toBeGreaterThan(1.7)
    expect(meta.hasAudio).toBe(true)
    expect(lastRatio).toBeGreaterThan(0)
  }, 60000)
})
