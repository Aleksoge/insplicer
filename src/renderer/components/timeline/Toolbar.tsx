import { Scissors, Trash2, Undo2, Redo2, ArrowUpDown, Minus, Plus, Maximize2 } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useUndoRedo, useTotalDuration } from '@/store/selectors'
import { IconButton, Slider } from '@/components/ui'
import styles from './Toolbar.module.css'

export function Toolbar({ onFit }: { onFit: () => void }) {
  const splitAtPlayhead = useStore((s) => s.splitAtPlayhead)
  const removeSelected = useStore((s) => s.removeSelected)
  const swapTracks = useStore((s) => s.swapTracks)
  const zoom = useStore((s) => s.ui.zoom)
  const setZoom = useStore((s) => s.setZoom)
  const selectedId = useStore((s) => s.ui.selectedClipId)
  const { undo, redo, canUndo, canRedo } = useUndoRedo()
  const hasClips = useTotalDuration() > 0

  return (
    <div className={styles.toolbar}>
      <IconButton label="Разрезать по плейхеду (Ctrl+K)" onClick={splitAtPlayhead} disabled={!hasClips}>
        <Scissors size={18} />
      </IconButton>
      <IconButton label="Удалить клип (Del)" tone="danger" onClick={removeSelected} disabled={!selectedId}>
        <Trash2 size={18} />
      </IconButton>
      <span className={styles.sep} />
      <IconButton label="Отменить (Ctrl+Z)" onClick={undo} disabled={!canUndo}>
        <Undo2 size={18} />
      </IconButton>
      <IconButton label="Повторить (Ctrl+Shift+Z)" onClick={redo} disabled={!canRedo}>
        <Redo2 size={18} />
      </IconButton>
      <span className={styles.sep} />
      <IconButton label="Поменять дорожки местами" onClick={swapTracks} disabled={!hasClips}>
        <ArrowUpDown size={18} />
      </IconButton>

      <div className={styles.spacer} />

      <IconButton label="Вписать всё (показать целиком)" onClick={onFit} disabled={!hasClips}>
        <Maximize2 size={17} />
      </IconButton>
      <span className={styles.sep} />
      <IconButton label="Уменьшить масштаб" size="sm" onClick={() => setZoom(zoom / 1.3)} disabled={!hasClips}>
        <Minus size={16} />
      </IconButton>
      <div className={styles.zoom}>
        <Slider ariaLabel="Масштаб таймлайна" min={4} max={400} step={1} value={zoom} onValueChange={setZoom} />
      </div>
      <IconButton label="Увеличить масштаб" size="sm" onClick={() => setZoom(zoom * 1.3)} disabled={!hasClips}>
        <Plus size={16} />
      </IconButton>
    </div>
  )
}
