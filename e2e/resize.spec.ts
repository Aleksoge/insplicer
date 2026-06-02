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

test('resizable: ширина aside и высота дорожек применяются', async () => {
  const app = await electron.launch({ args: ['.'], env: guiEnv() })
  try {
    const page = await app.firstWindow()
    await page.getByText('Insplicer').waitFor()
    await page.waitForTimeout(250) // дать отработать загрузке сохранённой раскладки

    await page.evaluate(() => {
      const s = (window as unknown as Win).__insplicer.store.getState()
      s.setAsideWidth(420)
      s.setDockHeight(190)
    })
    await page.waitForTimeout(150)

    const asideW = await page.evaluate(() => document.querySelector('aside')?.getBoundingClientRect().width ?? 0)
    expect(Math.round(asideW)).toBe(420)

    const dockH = await page.evaluate(
      () => document.querySelector('[class*="dock"]')?.getBoundingClientRect().height ?? 0,
    )
    expect(Math.round(dockH)).toBe(190)

    // клампы соблюдаются
    await page.evaluate(() => (window as unknown as Win).__insplicer.store.getState().setAsideWidth(99999))
    const clamped = await page.evaluate(
      () => (window as unknown as Win).__insplicer.store.getState().ui.asideWidth,
    )
    expect(clamped).toBeLessThanOrEqual(560)
  } finally {
    await app.close()
  }
})
