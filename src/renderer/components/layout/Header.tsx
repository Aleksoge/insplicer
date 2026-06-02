import { useState } from 'react'
import { Scissors, Download, Heart } from 'lucide-react'
import { Button, IconButton, ThemeToggle } from '@/components/ui'
import { SupportDialog } from '@/components/support/SupportDialog'
import { useStore } from '@/store/useStore'
import styles from './Header.module.css'

export function Header({ onExport }: { onExport: () => void }) {
  const clipCount = useStore((s) => Object.keys(s.project.clipsById).length)
  const [supportOpen, setSupportOpen] = useState(false)
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <span className={styles.logo}>
          <Scissors size={18} />
        </span>
        <span className={styles.name}>Insplicer</span>
      </div>
      <div className={styles.actions}>
        <IconButton label="Поддержать" onClick={() => setSupportOpen(true)}>
          <Heart size={18} />
        </IconButton>
        <ThemeToggle />
        <Button variant="primary" iconLeft={<Download size={16} />} disabled={clipCount === 0} onClick={onExport}>
          Экспорт
        </Button>
      </div>
      <SupportDialog open={supportOpen} onClose={() => setSupportOpen(false)} />
    </header>
  )
}
