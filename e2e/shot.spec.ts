import { test, _electron as electron } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

function guiEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && k !== 'ELECTRON_RUN_AS_NODE') env[k] = v
  }
  return env
}

const dir = resolve('.shots')
mkdirSync(dir, { recursive: true })

// Не часть обычного прогона — инструмент для визуальной проверки дизайна.
test('скриншоты состояний', async () => {
  const app = await electron.launch({ args: ['.'], env: guiEnv() })
  const page = await app.firstWindow()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE.ERROR:', m.text())
  })
  await page.getByText('Insplicer').waitFor()
  await page.waitForTimeout(500)
  await page.screenshot({ path: resolve(dir, 'empty-dark.png') })

  await page.evaluate(() => {
    const w = window as unknown as { __insplicer: { store: { getState: () => { setTheme: (t: string) => void } } } }
    w.__insplicer.store.getState().setTheme('light')
  })
  await page.waitForTimeout(350)
  await page.screenshot({ path: resolve(dir, 'empty-light.png') })

  await page.evaluate(() => {
    const w = window as unknown as { __insplicer: { store: { getState: () => Record<string, (...a: unknown[]) => void> } } }
    const s = w.__insplicer.store.getState()
    s.setTheme('dark')
    s.addMedia({ id: 'm1', filePath: 'C:/a.mp4', name: 'beach_sunset.mp4', durationSec: 12.4, width: 1920, height: 1080, fps: 30, hasAudio: true, codec: 'h264', thumbUrl: null })
    s.addMedia({ id: 'm2', filePath: 'C:/b.mp4', name: 'drone_over_mountains_4k.mp4', durationSec: 47, width: 3840, height: 2160, fps: 60, hasAudio: false, codec: 'hevc', thumbUrl: null })
    s.addMedia({ id: 'm3', filePath: 'C:/c.mov', name: 'interview_take_2.mov', durationSec: 95, width: 1280, height: 720, fps: 25, hasAudio: true, codec: 'h264', thumbUrl: null })
  })
  await page.waitForTimeout(350)
  await page.screenshot({ path: resolve(dir, 'media-dark.png') })

  await page.evaluate(() => {
    const w = window as unknown as { __insplicer: { store: { getState: () => Record<string, (...a: unknown[]) => void> } } }
    const s = w.__insplicer.store.getState()
    s.addClipsFromMedia(['m1', 'm2'], 'track-1')
    s.addClipFromMedia('m3', 'track-2', 1)
    s.setCurrentSec(8)
  })
  await page.waitForTimeout(350)
  await page.screenshot({ path: resolve(dir, 'app-dark.png') })

  await page.evaluate(() => {
    const w = window as unknown as { __insplicer: { store: { getState: () => { setTheme: (t: string) => void } } } }
    w.__insplicer.store.getState().setTheme('light')
  })
  await page.waitForTimeout(300)
  await page.screenshot({ path: resolve(dir, 'app-light.png') })
  await page.evaluate(() => {
    const w = window as unknown as { __insplicer: { store: { getState: () => { setTheme: (t: string) => void } } } }
    w.__insplicer.store.getState().setTheme('dark')
  })
  await page.waitForTimeout(200)

  await page.getByRole('button', { name: 'Экспорт', exact: true }).click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: resolve(dir, 'export-dialog.png') })

  await page.getByRole('button', { name: 'Google Drive' }).click()
  await page.waitForTimeout(250)
  await page.screenshot({ path: resolve(dir, 'export-drive.png') })

  await app.close()
})
