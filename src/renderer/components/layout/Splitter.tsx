import { type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { cn } from '@/components/ui'
import styles from './Splitter.module.css'

interface SplitterProps {
  axis: 'x' | 'y'
  dir?: 1 | -1 // куда растёт значение при движении указателя
  value: number
  min: number
  max: number
  onChange: (v: number) => void
  ariaLabel: string
}

export function Splitter({ axis, dir = 1, value, min, max, onChange, ariaLabel }: SplitterProps) {
  const clamp = (v: number): number => Math.min(max, Math.max(min, v))

  const onPointerDown = (e: ReactPointerEvent): void => {
    e.preventDefault()
    const startPos = axis === 'x' ? e.clientX : e.clientY
    const base = value
    const move = (ev: PointerEvent): void => {
      const cur = axis === 'x' ? ev.clientX : ev.clientY
      onChange(clamp(base + (cur - startPos) * dir))
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    document.body.style.cursor = axis === 'x' ? 'col-resize' : 'row-resize'
    document.body.style.userSelect = 'none'
  }

  const onKeyDown = (e: ReactKeyboardEvent): void => {
    const step = e.shiftKey ? 32 : 8
    const apply = (delta: number): void => {
      e.preventDefault()
      onChange(clamp(value + delta))
    }
    if (axis === 'x') {
      if (e.key === 'ArrowRight') apply(step)
      if (e.key === 'ArrowLeft') apply(-step)
    } else {
      if (e.key === 'ArrowUp') apply(step)
      if (e.key === 'ArrowDown') apply(-step)
    }
  }

  return (
    <div
      className={cn(styles.splitter, axis === 'x' ? styles.x : styles.y)}
      role="separator"
      aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'}
      aria-label={ariaLabel}
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
    />
  )
}
