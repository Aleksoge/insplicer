import { useState } from 'react'
import { FolderOpen, CheckCircle2, AlertTriangle, RotateCcw } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useOrderedClips, useTotalDuration } from '@/store/selectors'
import { useExport } from '@/hooks/useExport'
import { formatTimecode } from '@/domain/time'
import { Dialog, Button, ProgressBar, cn } from '@/components/ui'
import styles from './ExportDialog.module.css'

const RES = [
  { id: '1080', label: '1080p', w: 1920, h: 1080 },
  { id: '720', label: '720p', w: 1280, h: 720 },
] as const

const QUAL = [
  { id: 'fast', label: 'Быстро', crf: 23, preset: 'veryfast' },
  { id: 'balanced', label: 'Баланс', crf: 20, preset: 'medium' },
  { id: 'best', label: 'Качество', crf: 18, preset: 'slow' },
] as const

export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ordered = useOrderedClips()
  const total = useTotalDuration()
  const mediaById = useStore((s) => s.project.mediaById)
  const fps = useStore((s) => s.project.canvas.fps)
  const status = useStore((s) => s.exportStatus)
  const setExportStatus = useStore((s) => s.setExportStatus)
  const { run, cancel } = useExport()
  const [resId, setResId] = useState<(typeof RES)[number]['id']>('1080')
  const [qualId, setQualId] = useState<(typeof QUAL)[number]['id']>('balanced')

  const res = RES.find((r) => r.id === resId)!
  const qual = QUAL.find((q) => q.id === qualId)!

  const startExport = async (): Promise<void> => {
    const outPath = await window.api.saveDialog('video.mp4')
    if (!outPath) return
    const segments = ordered.map((o) => {
      const m = mediaById[o.clip.mediaId]!
      return { filePath: m.filePath, inSec: o.clip.inSec, outSec: o.clip.outSec, hasAudio: m.hasAudio }
    })
    void run({ outPath, canvas: { width: res.w, height: res.h, fps }, segments, quality: { crf: qual.crf, preset: qual.preset } })
  }

  const handleOpenChange = (next: boolean): void => {
    if (next) return
    if (status.state === 'running') return // нельзя закрыть во время экспорта
    setExportStatus({ state: 'idle' })
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange} title="Экспорт видео">
      {status.state === 'running' ? (
        <div className={styles.run}>
          <div className={styles.pctRow}>
            <span className={styles.pct}>{Math.round(status.ratio * 100)}%</span>
            {status.etaSec != null && status.etaSec > 0.5 && (
              <span className={styles.eta}>осталось ~ {formatTimecode(status.etaSec)}</span>
            )}
          </div>
          <ProgressBar ratio={status.ratio} label="Прогресс экспорта" />
          <div className={styles.actions}>
            <Button variant="secondary" onClick={cancel}>
              Отмена
            </Button>
          </div>
        </div>
      ) : status.state === 'done' ? (
        <div className={styles.result}>
          <CheckCircle2 className={styles.okIcon} size={40} />
          <div className={styles.resultTitle}>Готово</div>
          <div className={styles.resultHint}>Видео сохранено.</div>
          <div className={styles.actions}>
            <Button variant="secondary" iconLeft={<FolderOpen size={16} />} onClick={() => void window.api.showInFolder(status.outPath)}>
              Показать в папке
            </Button>
            <Button variant="primary" onClick={() => handleOpenChange(false)}>
              Закрыть
            </Button>
          </div>
        </div>
      ) : status.state === 'error' ? (
        <div className={styles.result}>
          <AlertTriangle className={styles.errIcon} size={36} />
          <div className={styles.resultTitle}>Не удалось экспортировать</div>
          <pre className={styles.errBox}>{status.error}</pre>
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => handleOpenChange(false)}>
              Закрыть
            </Button>
            <Button variant="primary" iconLeft={<RotateCcw size={16} />} onClick={startExport}>
              Повторить
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.form}>
          <div className={styles.section}>
            <span className={styles.label}>Разрешение</span>
            <div className={styles.seg}>
              {RES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={cn(styles.segBtn, resId === r.id && styles.segActive)}
                  onClick={() => setResId(r.id)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.section}>
            <span className={styles.label}>Качество</span>
            <div className={styles.seg}>
              {QUAL.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  className={cn(styles.segBtn, qualId === q.id && styles.segActive)}
                  onClick={() => setQualId(q.id)}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.summary}>
            <div>
              <span>Клипов</span>
              <b>{ordered.length}</b>
            </div>
            <div>
              <span>Длительность</span>
              <b>{formatTimecode(total)}</b>
            </div>
            <div>
              <span>Формат</span>
              <b>MP4 · {res.label} · {fps} fps</b>
            </div>
          </div>

          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => handleOpenChange(false)}>
              Отмена
            </Button>
            <Button variant="primary" onClick={startExport} disabled={ordered.length === 0}>
              Сохранить и экспортировать
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
