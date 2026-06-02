import { useEffect, useRef, useState } from 'react'
import { FolderOpen, CheckCircle2, AlertTriangle, RotateCcw, Copy, Check, ExternalLink } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useOrderedClips, useTotalDuration } from '@/store/selectors'
import { useExport } from '@/hooks/useExport'
import { formatTimecode } from '@/domain/time'
import { Dialog, Button, ProgressBar, cn } from '@/components/ui'
import { DriveAuth } from './DriveAuth'
import type { DriveStatus, ExportRequest } from '@shared/types'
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
  const { run, runDrive, cancel } = useExport()
  const [resId, setResId] = useState<(typeof RES)[number]['id']>('1080')
  const [qualId, setQualId] = useState<(typeof QUAL)[number]['id']>('balanced')
  const [mode, setMode] = useState<'local' | 'drive'>('local')
  const [drive, setDrive] = useState<DriveStatus | null>(null)
  const [copied, setCopied] = useState(false)
  const linkRef = useRef<HTMLInputElement>(null)

  const res = RES.find((r) => r.id === resId)!
  const qual = QUAL.find((q) => q.id === qualId)!

  const refreshDrive = (): void => {
    void window.api.gdriveStatus().then(setDrive)
  }
  useEffect(() => {
    if (open) refreshDrive()
  }, [open])

  const buildReq = (outPath: string): ExportRequest => ({
    outPath,
    canvas: { width: res.w, height: res.h, fps },
    segments: ordered.map((o) => {
      const m = mediaById[o.clip.mediaId]!
      return { filePath: m.filePath, inSec: o.clip.inSec, outSec: o.clip.outSec, hasAudio: m.hasAudio }
    }),
    quality: { crf: qual.crf, preset: qual.preset },
  })

  const startLocal = async (): Promise<void> => {
    const outPath = await window.api.saveDialog('video.mp4')
    if (!outPath) return
    void run(buildReq(outPath))
  }
  const startDrive = (): void => {
    void runDrive(buildReq(`insplicer-${Date.now()}.mp4`))
  }

  const handleOpenChange = (next: boolean): void => {
    if (next) return
    if (status.state === 'running') return
    setExportStatus({ state: 'idle' })
    setCopied(false)
    onClose()
  }

  const copyLink = (): void => {
    const el = linkRef.current
    if (!el) return
    el.select()
    document.execCommand('copy')
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const phaseLabel =
    status.state === 'running'
      ? status.phase === 'upload'
        ? 'Загрузка в Google Drive…'
        : status.phase === 'encode'
          ? 'Кодирование…'
          : 'Экспорт…'
      : ''

  return (
    <Dialog open={open} onOpenChange={handleOpenChange} title="Экспорт видео">
      {status.state === 'running' ? (
        <div className={styles.run}>
          <div className={styles.pctRow}>
            <span className={styles.pct}>{Math.round(status.ratio * 100)}%</span>
            <span className={styles.eta}>
              {phaseLabel}
              {status.etaSec != null && status.etaSec > 0.5 ? ` · осталось ~ ${formatTimecode(status.etaSec)}` : ''}
            </span>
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
          {status.link ? (
            <>
              <div className={styles.resultHint}>Публичная ссылка — доступна всем, кому её отправишь:</div>
              <div className={styles.linkBox}>
                <input
                  ref={linkRef}
                  className={styles.linkInput}
                  readOnly
                  value={status.link}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  iconLeft={copied ? <Check size={15} /> : <Copy size={15} />}
                  onClick={copyLink}
                >
                  {copied ? 'Скопировано' : 'Копировать'}
                </Button>
              </div>
              <div className={styles.actions}>
                <Button
                  variant="secondary"
                  iconLeft={<ExternalLink size={15} />}
                  onClick={() => window.open(status.link!, '_blank')}
                >
                  Открыть
                </Button>
                <Button variant="primary" onClick={() => handleOpenChange(false)}>
                  Закрыть
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.resultHint}>Видео сохранено.</div>
              <div className={styles.actions}>
                {status.outPath && (
                  <Button
                    variant="secondary"
                    iconLeft={<FolderOpen size={16} />}
                    onClick={() => void window.api.showInFolder(status.outPath!)}
                  >
                    Показать в папке
                  </Button>
                )}
                <Button variant="primary" onClick={() => handleOpenChange(false)}>
                  Закрыть
                </Button>
              </div>
            </>
          )}
        </div>
      ) : status.state === 'error' ? (
        <div className={styles.result}>
          <AlertTriangle className={styles.errIcon} size={36} />
          <div className={styles.resultTitle}>Не удалось</div>
          <pre className={styles.errBox}>{status.error}</pre>
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => handleOpenChange(false)}>
              Закрыть
            </Button>
            <Button
              variant="primary"
              iconLeft={<RotateCcw size={16} />}
              onClick={mode === 'drive' ? startDrive : startLocal}
            >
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

          <div className={styles.tabs}>
            <button
              type="button"
              className={cn(styles.tab, mode === 'local' && styles.tabActive)}
              onClick={() => setMode('local')}
            >
              На компьютер
            </button>
            <button
              type="button"
              className={cn(styles.tab, mode === 'drive' && styles.tabActive)}
              onClick={() => setMode('drive')}
            >
              Google Drive
            </button>
          </div>

          {mode === 'drive' && <DriveAuth status={drive} onRefresh={refreshDrive} />}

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
            {mode === 'drive' && (
              <div>
                <span>Папка в Drive</span>
                <b>Majestic RP</b>
              </div>
            )}
          </div>

          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => handleOpenChange(false)}>
              Отмена
            </Button>
            {mode === 'local' ? (
              <Button variant="primary" onClick={startLocal} disabled={ordered.length === 0}>
                Сохранить и экспортировать
              </Button>
            ) : (
              <Button variant="primary" onClick={startDrive} disabled={ordered.length === 0 || !drive?.signedIn}>
                Экспортировать и загрузить
              </Button>
            )}
          </div>
        </div>
      )}
    </Dialog>
  )
}
