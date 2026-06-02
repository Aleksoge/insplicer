import type { OrderedClip } from '@/domain/timeline'
import type { Clip } from '@/store/useStore'

export const TRACK_HEIGHT = 60
export const RULER_HEIGHT = 26
export const CONTENT_PAD = 80 // запас справа, px

/** MIME для перетаскивания клипа из медиатеки на дорожку. */
export const MEDIA_DND = 'application/x-insplicer-media'

/** Глобальный индекс вставки по времени (по центрам клипов). */
export function insertIndexAt(ordered: OrderedClip<Clip>[], sec: number): number {
  let i = 0
  for (const o of ordered) {
    if (o.globalStartSec + o.durationSec / 2 < sec) i++
    else break
  }
  return i
}

/** Шаг линейки в секундах — целимся в ~80px между метками. */
export function rulerStep(zoom: number): number {
  const target = 80 / zoom
  const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600]
  return steps.find((s) => s >= target) ?? 600
}
