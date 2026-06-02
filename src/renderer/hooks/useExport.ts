import { useCallback } from 'react'
import { useStore } from '@/store/useStore'
import type { ExportRequest } from '@shared/types'

export function useExport(): { run: (req: ExportRequest) => Promise<void>; cancel: () => void } {
  const setExportStatus = useStore((s) => s.setExportStatus)
  const setExportProgress = useStore((s) => s.setExportProgress)

  const run = useCallback(
    async (req: ExportRequest) => {
      setExportStatus({ state: 'running', ratio: 0 })
      const unsub = window.api.onExportProgress((p) => setExportProgress(p))
      try {
        const res = await window.api.exportVideo(req)
        if (res.ok) setExportStatus({ state: 'done', outPath: req.outPath })
        else if (res.error === 'Экспорт отменён') setExportStatus({ state: 'idle' })
        else setExportStatus({ state: 'error', error: res.error })
      } finally {
        unsub()
      }
    },
    [setExportStatus, setExportProgress],
  )

  const cancel = useCallback(() => window.api.cancelExport(), [])
  return { run, cancel }
}
