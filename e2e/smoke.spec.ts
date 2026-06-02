import { test, expect, _electron as electron } from '@playwright/test'

// В окружении задана ELECTRON_RUN_AS_NODE=1 (электрон стартует как node, без окна).
// Для GUI-запуска вычищаем эту переменную из env дочернего процесса.
function guiEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && k !== 'ELECTRON_RUN_AS_NODE') env[k] = v
  }
  return env
}

// Минимальный smoke: приложение стартует, рендерит каркас и preload-мост жив.
// Расширяется в Phase 10 (импорт → разрез → экспорт).
test('приложение запускается и показывает каркас', async () => {
  const app = await electron.launch({ args: ['.'], env: guiEnv() })
  try {
    const page = await app.firstWindow()
    await expect(page.getByText('Insplicer').first()).toBeVisible()

    const hasApi = await page.evaluate(
      () => typeof (window as unknown as { api?: { openFiles?: unknown } }).api?.openFiles === 'function',
    )
    expect(hasApi).toBe(true)
  } finally {
    await app.close()
  }
})
