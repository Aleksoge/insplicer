import { Scissors, Download } from 'lucide-react'
import { Button, ThemeToggle } from '@/components/ui'
import { useStore } from '@/store/useStore'
import styles from './Header.module.css'

export function Header({ onExport }: { onExport: () => void }) {
  const clipCount = useStore((s) => Object.keys(s.project.clipsById).length)
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <span className={styles.logo}>
          <Scissors size={18} />
        </span>
        <span className={styles.name}>Insplicer</span>
      </div>
      <div className={styles.actions}>
        <ThemeToggle />
        <Button variant="primary" iconLeft={<Download size={16} />} disabled={clipCount === 0} onClick={onExport}>
          Экспорт
        </Button>
      </div>
    </header>
  )
}
