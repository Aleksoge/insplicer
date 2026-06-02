import { test, expect, _electron as electron } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ffmpegPath from 'ffmpeg-static'

function guiEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && k !== 'ELECTRON_RUN_AS_NODE') env[k] = v
  }
  return env
}

/* eslint-disable @typescript-eslint/no-explicit-any */

test('экспорт через IPC создаёт валидный mp4', async () => {
  const work = mkdtempSync(join(tmpdir(), 'insp-exp-'))
  const src = join(work, 'src.mp4')
  const out = join(work, 'out.mp4')
  const gen = spawnSync(
    ffmpegPath as string,
    [
      '-y', '-f', 'lavfi', '-i', 'testsrc=duration=2:size=320x240:rate=30',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', src,
    ],
    { encoding: 'utf8' },
  )
  expect(gen.status).toBe(0)

  const app = await electron.launch({ args: ['.'], env: guiEnv() })
  try {
    const page = await app.firstWindow()
    await page.getByText('Insplicer').waitFor()

    const res = await page.evaluate(
      async ({ src, out }) => {
        const api = (window as any).api
        return api.exportVideo({
          outPath: out,
          canvas: { width: 320, height: 240, fps: 30 },
          quality: { crf: 28, preset: 'veryfast' },
          segments: [
            { filePath: src, inSec: 0, outSec: 1, hasAudio: true },
            { filePath: src, inSec: 1, outSec: 2, hasAudio: false },
          ],
        })
      },
      { src, out },
    )

    expect(res).toEqual({ ok: true })
    expect(existsSync(out)).toBe(true)
  } finally {
    await app.close()
    rmSync(work, { recursive: true, force: true })
  }
})
