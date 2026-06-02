import { useEffect, useState } from 'react'
import { TooltipProvider } from '@/components/ui'
import { Header } from '@/components/layout/Header'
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
  const [exportOpen, setExportOpen] = useState(false)
  useShortcuts(() => setExportOpen(true))

  useEffect(() => {
    void window.api?.storeGet<'dark' | 'light'>('theme').then((t) => {
      if (t === 'dark' || t === 'light') setTheme(t)
    })
  }, [setTheme])

  return (
    <TooltipProvider delayDuration={300}>
      <div className={styles.app}>
        <Header onExport={() => setExportOpen(true)} />
        <div className={styles.middle}>
          <aside className={styles.aside}>
            <MediaLibrary />
          </aside>
          <section className={styles.stage}>
            <Preview />
          </section>
        </div>
        <div className={styles.dock}>
          <Timeline />
        </div>
      </div>
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />
      <Toaster />
    </TooltipProvider>
  )
}
