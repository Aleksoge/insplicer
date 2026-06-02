import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useStore, type Clip } from '@/store/useStore'
import { globalToLocal, type OrderedClip } from '@/domain/timeline'
import { clipUrl } from '@shared/clipUrl'

/**
 * Виртуальный плеер: проигрывает «сплющенную» последовательность клипов одним
 * <video>, переключая источник на границах клипов. Глобальное время плеера —
 * единственный источник правды; движок синхронизирует <video> с ним.
 */
export function usePlayer(ordered: OrderedClip<Clip>[]): RefObject<HTMLVideoElement> {
  const videoRef = useRef<HTMLVideoElement>(null)
  const playing = useStore((s) => s.player.playing)
  const volume = useStore((s) => s.player.volume)
  const muted = useStore((s) => s.player.muted)
  const currentSec = useStore((s) => s.player.currentSec)
  const mediaById = useStore((s) => s.project.mediaById)

  const orderedRef = useRef(ordered)
  orderedRef.current = ordered
  const mediaRef = useRef(mediaById)
  mediaRef.current = mediaById

  const loadClip = (v: HTMLVideoElement, o: OrderedClip<Clip>, seekTo: number, autoplay: boolean): void => {
    const changing = v.dataset['clipid'] !== o.clip.id
    if (changing) {
      const media = mediaRef.current[o.clip.mediaId]
      if (!media) return
      v.dataset['clipid'] = o.clip.id
      v.src = clipUrl(media.filePath)
    }
    const apply = (): void => {
      if (Math.abs(v.currentTime - seekTo) > 0.05) {
        try {
          v.currentTime = seekTo
        } catch {
          /* ещё не seekable */
        }
      }
      if (autoplay) void v.play()
    }
    if (!changing && v.readyState >= 1) apply()
    else v.addEventListener('loadedmetadata', apply, { once: true })
  }

  const hit = useMemo(() => globalToLocal(ordered, currentSec), [ordered, currentSec])

  useEffect(() => {
    const v = videoRef.current
    if (v) {
      v.volume = volume
      v.muted = muted
    }
  }, [volume, muted])

  // на паузе показываем кадр под плейхедом (скраб)
  useEffect(() => {
    const v = videoRef.current
    if (!v || playing || !hit) return
    const o = orderedRef.current.find((x) => x.clip.id === hit.clip.id)
    if (o) loadClip(v, o, hit.sourceSec, false)
  }, [playing, hit])

  // движок воспроизведения (запускается/останавливается по play/pause)
  useEffect(() => {
    const v = videoRef.current
    if (!v || !playing) {
      v?.pause()
      return
    }
    const start = globalToLocal(orderedRef.current, useStore.getState().player.currentSec)
    let activeO = start ? orderedRef.current.find((x) => x.clip.id === start.clip.id) ?? null : null
    if (!activeO || !start) {
      useStore.getState().pause()
      return
    }
    loadClip(v, activeO, start.sourceSec, true)

    let raf = 0
    const tick = (): void => {
      raf = requestAnimationFrame(tick)
      const o = activeO
      if (!o) return
      const ord = orderedRef.current
      const ct = v.currentTime
      if (ct >= o.clip.outSec - 0.04 || v.ended) {
        const idx = ord.findIndex((x) => x.clip.id === o.clip.id)
        const next = idx >= 0 ? ord[idx + 1] : undefined
        if (next) {
          activeO = next
          loadClip(v, next, next.clip.inSec, true)
          useStore.getState().setCurrentSec(next.globalStartSec)
        } else {
          useStore.getState().pause()
        }
      } else if (v.dataset['clipid'] === o.clip.id) {
        useStore.getState().setCurrentSec(o.globalStartSec + (ct - o.clip.inSec))
      }
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      v.pause()
    }
    // намеренно зависим только от playing: движок владеет позицией во время игры
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing])

  return videoRef
}
