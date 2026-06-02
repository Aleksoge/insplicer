import { useRef, useCallback, useEffect, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { useStore } from '@/store/useStore'
import { useOrderedClips, useTotalDuration } from '@/store/selectors'
import { useImport } from '@/hooks/useDropFiles'
import { EmptyState } from '@/components/ui'
import { Toolbar } from './Toolbar'
import { Ruler } from './Ruler'
import { Track } from './Track'
import { Playhead } from './Playhead'
import { insertIndexAt, CONTENT_PAD, MEDIA_DND } from './coords'
import styles from './Timeline.module.css'

export function Timeline() {
  const ordered = useOrderedClips()
  const total = useTotalDuration()
  const zoom = useStore((s) => s.ui.zoom)
  const tracks = useStore((s) => s.project.tracks)
  const setCurrentSec = useStore((s) => s.setCurrentSec)
  const select = useStore((s) => s.select)
  const moveClip = useStore((s) => s.moveClip)
  const addClipFromMedia = useStore((s) => s.addClipFromMedia)
  const addClipsFromMedia = useStore((s) => s.addClipsFromMedia)
  const setZoom = useStore((s) => s.setZoom)
  const importPaths = useImport()

  const scrollRef = useRef<HTMLDivElement>(null)
  const lanesRef = useRef<HTMLDivElement>(null)
  const hasClips = ordered.length > 0
  const contentWidth = total * zoom + CONTENT_PAD

  const fit = useCallback(() => {
    const el = scrollRef.current
    if (!el || total <= 0) return
    setZoom((el.clientWidth - CONTENT_PAD) / total)
  }, [total, setZoom])

  // авто-вписывание при появлении первых клипов
  const hadClips = useRef(false)
  useEffect(() => {
    if (hasClips && !hadClips.current) fit()
    hadClips.current = hasClips
  }, [hasClips, fit])

  const secAtClientX = (clientX: number): number => {
    const el = scrollRef.current
    if (!el) return 0
    const rect = el.getBoundingClientRect()
    return Math.max(0, (clientX - rect.left + el.scrollLeft) / zoom)
  }
  const trackAtClientY = (clientY: number): string => {
    const el = lanesRef.current
    if (!el) return tracks[0]!.id
    const rect = el.getBoundingClientRect()
    const idx = clientY < rect.top + rect.height / 2 ? 0 : 1
    return tracks[idx]?.id ?? tracks[0]!.id
  }

  const onMove = (clipId: string, clientX: number, clientY: number): void => {
    const sec = secAtClientX(clientX)
    const index = insertIndexAt(
      ordered.filter((o) => o.clip.id !== clipId),
      sec,
    )
    moveClip(clipId, trackAtClientY(clientY), index)
  }
  const onSeek = (clientX: number): void => setCurrentSec(secAtClientX(clientX))
  const onLanePointerDown = (e: ReactPointerEvent): void => {
    select(null)
    onSeek(e.clientX)
  }

  const onDrop = (e: DragEvent): void => {
    e.preventDefault()
    const trackId = trackAtClientY(e.clientY)
    const index = insertIndexAt(ordered, secAtClientX(e.clientX))
    const mediaId = e.dataTransfer.getData(MEDIA_DND)
    if (mediaId) {
      addClipFromMedia(mediaId, trackId, index)
      return
    }
    const paths = Array.from(e.dataTransfer.files)
      .map((f) => window.api.pathForFile(f))
      .filter(Boolean)
    if (paths.length) void importPaths(paths).then((ids) => addClipsFromMedia(ids, trackId))
  }

  return (
    <div className={styles.timeline}>
      <Toolbar onFit={fit} />
      <div
        className={styles.scroll}
        ref={scrollRef}
        onDragOver={(e) => {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
        }}
        onDrop={onDrop}
      >
        {hasClips ? (
          <div className={styles.content} style={{ width: contentWidth }}>
            <Ruler total={total} zoom={zoom} onSeek={onSeek} />
            <div className={styles.lanes} ref={lanesRef} onPointerDown={onLanePointerDown}>
              {tracks.map((t) => (
                <Track
                  key={t.id}
                  track={t}
                  clips={ordered.filter((o) => o.clip.trackId === t.id)}
                  zoom={zoom}
                  onMove={onMove}
                />
              ))}
            </div>
            <Playhead zoom={zoom} scrollRef={scrollRef} />
          </div>
        ) : (
          <div className={styles.empty}>
            <EmptyState compact title="Таймлайн пуст" hint="Перетащите видео сюда или дважды кликните файл в медиатеке" />
          </div>
        )}
      </div>
    </div>
  )
}
