import { useEffect, useState } from 'react'
import { TooltipProvider } from '@/components/ui'
import { Header } from '@/components/layout/Header'
import { Splitter } from '@/components/layout/Splitter'
import { MediaLibrary } from '@/components/library/MediaLibrary'
import { Preview } from '@/components/preview/Preview'
import { Timeline } from '@/components/timeline/Timeline'
import { ExportDialog } from '@/components/export/ExportDialog'
import { Toaster } from '@/components/layout/Toaster'
import { useStore } from '@/store/useStore'
import { useShortcuts } from '@/hooks/useShortcuts'
import styles from './App.module.css'

export default function App() {
  const setTheme = useStore((s) => s.setTheme)
  const asideWidth = useStore((s) => s.ui.asideWidth)
  const dockHeight = useStore((s) => s.ui.dockHeight)
  const setAsideWidth = useStore((s) => s.setAsideWidth)
  const setDockHeight = useStore((s) => s.setDockHeight)
  const [exportOpen, setExportOpen] = useState(false)
  useShortcuts(() => setExportOpen(true))

  // загрузка сохранённых настроек
  useEffect(() => {
    void window.api?.storeGet<'dark' | 'light'>('theme').then((t) => {
      if (t === 'dark' || t === 'light') setTheme(t)
    })
    void window.api?.storeGet<{ asideWidth?: number; dockHeight?: number }>('layout').then((l) => {
      if (l?.asideWidth) setAsideWidth(l.asideWidth)
      if (l?.dockHeight) setDockHeight(l.dockHeight)
    })
  }, [setTheme, setAsideWidth, setDockHeight])

  // сохранение раскладки (с задержкой, чтобы не спамить IPC во время перетаскивания)
  useEffect(() => {
    const t = setTimeout(() => void window.api?.storeSet('layout', { asideWidth, dockHeight }), 400)
    return () => clearTimeout(t)
  }, [asideWidth, dockHeight])

  const maxDock = Math.max(220, (typeof window !== 'undefined' ? window.innerHeight : 800) - 320)

  return (
    <TooltipProvider delayDuration={300}>
      <div className={styles.app}>
        <Header onExport={() => setExportOpen(true)} />
        <div className={styles.middle}>
          <aside className={styles.aside} style={{ width: asideWidth }}>
            <MediaLibrary />
          </aside>
          <Splitter
            axis="x"
            value={asideWidth}
            min={220}
            max={520}
            onChange={setAsideWidth}
            ariaLabel="Ширина панели медиа"
          />
          <section className={styles.stage}>
            <Preview />
          </section>
        </div>
        <Splitter
          axis="y"
          dir={-1}
          value={dockHeight}
          min={160}
          max={maxDock}
          onChange={setDockHeight}
          ariaLabel="Высота видеодорожек"
        />
        <div className={styles.dock} style={{ height: dockHeight }}>
          <Timeline />
        </div>
        <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />
        <Toaster />
      </div>
    </TooltipProvider>
  )
}
