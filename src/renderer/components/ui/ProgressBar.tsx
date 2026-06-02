import { cn } from './cn'
import styles from './ProgressBar.module.css'

export interface ProgressBarProps {
  ratio: number
  label?: string
  className?: string
}

export function ProgressBar({ ratio, label, className }: ProgressBarProps) {
  const pct = Math.round(Math.min(1, Math.max(0, ratio)) * 100)
  return (
    <div
      className={cn(styles.wrap, className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={styles.fill} style={{ width: `${pct}%` }} />
    </div>
  )
}
