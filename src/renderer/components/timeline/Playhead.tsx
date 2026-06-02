import { type RefObject } from 'react'
import { useStore } from '@/store/useStore'
import styles from './Playhead.module.css'

export function Playhead({ zoom, scrollRef }: { zoom: number; scrollRef: RefObject<HTMLDivElement | null> }) {
  const currentSec = useStore((s) => s.player.currentSec)
  const setCurrentSec = useStore((s) => s.setCurrentSec)

  const onPointerDown = (e: React.PointerEvent): void => {
    e.preventDefault()
    e.stopPropagation()
    const el = scrollRef.current
    if (!el) return
    const seek = (clientX: number): void => {
      const rect = el.getBoundingClientRect()
      setCurrentSec(Math.max(0, (clientX - rect.left + el.scrollLeft) / zoom))
    }
    const onMove = (ev: PointerEvent): void => seek(ev.clientX)
    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return (
    <div className={styles.playhead} style={{ transform: `translateX(${currentSec * zoom}px)` }}>
      <div
        className={styles.handle}
        onPointerDown={onPointerDown}
        role="slider"
        aria-label="Позиция воспроизведения"
        aria-valuenow={Math.round(currentSec)}
        tabIndex={0}
      />
      <div className={styles.line} />
    </div>
  )
}
