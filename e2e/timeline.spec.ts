import { test, expect, _electron as electron } from '@playwright/test'

function guiEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && k !== 'ELECTRON_RUN_AS_NODE') env[k] = v
  }
  return env
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Win = { __insplicer: { store: { getState: () => any } } }

test('таймлайн: разрез / undo / удаление через клавиши', async () => {
  const app = await electron.launch({ args: ['.'], env: guiEnv() })
  try {
    const page = await app.firstWindow()
    await page.getByText('Insplicer').waitFor()

    await page.evaluate(() => {
      const s = (window as unknown as Win).__insplicer.store.getState()
      s.addMedia({
        id: 'm1', filePath: 'C:/a.mp4', name: 'a.mp4', durationSec: 10,
        width: 1920, height: 1080, fps: 30, hasAudio: true, codec: 'h264', thumbUrl: null,
      })
      s.addClipFromMedia('m1', 'track-1')
      s.setCurrentSec(5)
    })

    const count = (): Promise<number> =>
      page.evaluate(() => Object.keys((window as unknown as Win).__insplicer.store.getState().project.clipsById).length)

    expect(await count()).toBe(1)

    await page.keyboard.press('Control+k') // разрез по плейхеду
    expect(await count()).toBe(2)

    await page.keyboard.press('Control+z') // отмена
    expect(await count()).toBe(1)

    await page.evaluate(() => {
      const st = (window as unknown as Win).__insplicer.store.getState()
      st.select(Object.keys(st.project.clipsById)[0])
    })
    await page.keyboard.press('Delete')
    expect(await count()).toBe(0)
  } finally {
    await app.close()
  }
})
