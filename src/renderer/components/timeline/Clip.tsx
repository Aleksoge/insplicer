import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { useStore } from '@/store/useStore'
import { formatTimecode } from '@/domain/time'
import { MIN_CLIP } from '@/domain/trim'
import type { OrderedClip } from '@/domain/timeline'
import type { Clip as ClipModel } from '@/store/useStore'
import { cn } from '@/components/ui'
import styles from './Clip.module.css'

interface Props {
  ordered: OrderedClip<ClipModel>
  zoom: number
  onMove: (clipId: string, clientX: number, clientY: number) => void
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi)

export function Clip({ ordered, zoom, onMove }: Props) {
  const { clip, order, globalStartSec, durationSec } = ordered
  const selected = useStore((s) => s.ui.selectedClipId === clip.id)
  const thumb = useStore((s) => s.mediaThumbs[clip.mediaId])
  const name = useStore((s) => s.project.mediaById[clip.mediaId]?.name ?? '')
  const mediaDuration = useStore((s) => s.project.mediaById[clip.mediaId]?.durationSec ?? clip.outSec)
  const select = useStore((s) => s.select)
  const trimClip = useStore((s) => s.trimClip)

  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null)
  const [trim, setTrim] = useState<{ edge: 'left' | 'right'; delta: number } | null>(null)
  const start = useRef({ x: 0, y: 0 })

  const beginMove = (e: ReactPointerEvent): void => {
    if (e.button !== 0) return
    e.stopPropagation()
    select(clip.id)
    start.current = { x: e.clientX, y: e.clientY }
    let moved = false
    const onMv = (ev: PointerEvent): void => {
      const dx = ev.clientX - start.current.x
      const dy = ev.clientY - start.current.y
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true
      if (moved) setDrag({ dx, dy })
    }
    const onUp = (ev: PointerEvent): void => {
      window.removeEventListener('pointermove', onMv)
      window.removeEventListener('pointerup', onUp)
      setDrag(null)
      if (moved) onMove(clip.id, ev.clientX, ev.clientY)
    }
    window.addEventListener('pointermove', onMv)
    window.addEventListener('pointerup', onUp)
  }

  const beginTrim = (edge: 'left' | 'right') => (e: ReactPointerEvent): void => {
    if (e.button !== 0) return
    e.stopPropagation()
    select(clip.id)
    const startX = e.clientX
    const maxShrink = durationSec - MIN_CLIP
    let delta = 0
    const onMv = (ev: PointerEvent): void => {
      const raw = (ev.clientX - startX) / zoom
      delta =
        edge === 'left'
          ? clamp(raw, -clip.inSec, maxShrink)
          : clamp(raw, -maxShrink, mediaDuration - clip.outSec)
      setTrim({ edge, delta })
    }
    const onUp = (): void => {
      window.removeEventListener('pointermove', onMv)
      window.removeEventListener('pointerup', onUp)
      setTrim(null)
      if (Math.abs(delta) > 0.001) trimClip(clip.id, edge, delta)
    }
    window.addEventListener('pointermove', onMv)
    window.addEventListener('pointerup', onUp)
  }

  let left = globalStartSec * zoom
  let width = durationSec * zoom
  if (trim) {
    if (trim.edge === 'left') {
      left += trim.delta * zoom
      width -= trim.delta * zoom
    } else {
      width += trim.delta * zoom
    }
  }

  const style: CSSProperties = {
    transform: `translate(${left + (drag?.dx ?? 0)}px, ${drag?.dy ?? 0}px)`,
    width: Math.max(width, MIN_CLIP * zoom),
    backgroundImage: thumb ? `linear-gradient(rgba(13,15,20,0.35), rgba(13,15,20,0.55)), url(${thumb})` : undefined,
  }

  return (
    <div
      className={cn(styles.clip, selected && styles.selected, drag && styles.dragging)}
      style={style}
      onPointerDown={beginMove}
      role="button"
      tabIndex={0}
      aria-label={`${name}, ${formatTimecode(durationSec)}, позиция ${order}`}
    >
      <span className={styles.badge}>{order}</span>
      <div className={styles.body}>
        <span className={styles.name}>{name}</span>
        <span className={styles.dur}>{formatTimecode(durationSec)}</span>
      </div>
      <div className={styles.handleLeft} onPointerDown={beginTrim('left')} aria-hidden="true" />
      <div className={styles.handleRight} onPointerDown={beginTrim('right')} aria-hidden="true" />
    </div>
  )
}
