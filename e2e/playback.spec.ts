import { test, expect, _electron as electron } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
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
type Win = { __insplicer: { store: { getState: () => any } } }

test('плеер реально проигрывает клип через clip://', async () => {
  const work = mkdtempSync(join(tmpdir(), 'insp-pb-'))
  const src = join(work, 'clip.mp4')
  const r = spawnSync(
    ffmpegPath as string,
    [
      '-y', '-f', 'lavfi', '-i', 'testsrc=duration=3:size=320x240:rate=30',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', src,
    ],
    { encoding: 'utf8' },
  )
  expect(r.status).toBe(0)

  const app = await electron.launch({ args: ['.'], env: guiEnv() })
  try {
    const page = await app.firstWindow()
    await page.getByText('Insplicer').waitFor()

    await page.evaluate((p) => {
      const s = (window as unknown as Win).__insplicer.store.getState()
      s.addMedia({
        id: 'm1', filePath: p, name: 'clip.mp4', durationSec: 3,
        width: 320, height: 240, fps: 30, hasAudio: true, codec: 'h264', thumbUrl: null,
      })
      s.addClipFromMedia('m1', 'track-1')
      s.setCurrentSec(0)
      s.setVolume(0) // muted → автоплей без жеста разрешён
      s.play()
    }, src)

    await page.waitForTimeout(1300)
    const cur = await page.evaluate(() => (window as unknown as Win).__insplicer.store.getState().player.currentSec)
    expect(cur).toBeGreaterThan(0.2)
  } finally {
    await app.close()
    rmSync(work, { recursive: true, force: true })
  }
})
