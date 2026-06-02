import { useMemo } from 'react'
import { formatTimecode } from '@/domain/time'
import { rulerStep } from './coords'
import styles from './Ruler.module.css'

export function Ruler({ total, zoom, onSeek }: { total: number; zoom: number; onSeek: (clientX: number) => void }) {
  const ticks = useMemo(() => {
    const step = rulerStep(zoom)
    const arr: number[] = []
    for (let t = 0; t <= total + step; t += step) arr.push(Math.round(t * 1000) / 1000)
    return arr
  }, [total, zoom])

  return (
    <div className={styles.ruler} onPointerDown={(e) => onSeek(e.clientX)}>
      {ticks.map((t) => (
        <div key={t} className={styles.tick} style={{ left: t * zoom }}>
          <span className={styles.label}>{formatTimecode(t)}</span>
        </div>
      ))}
    </div>
  )
}
