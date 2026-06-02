import type { ClipLike } from './timeline'

/** Минимальная длина клипа после обрезки/разреза, сек. */
export const MIN_CLIP = 0.1

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi)
}

/** Сдвигает точку входа (левый край). delta>0 — обрезаем сильнее слева. */
export function trimLeft<T extends ClipLike>(clip: T, deltaSec: number): T {
  const inSec = clamp(clip.inSec + deltaSec, 0, clip.outSec - MIN_CLIP)
  return { ...clip, inSec }
}

/** Сдвигает точку выхода (правый край), не выходя за длительность исходника. */
export function trimRight<T extends ClipLike>(clip: T, deltaSec: number, mediaDuration: number): T {
  const outSec = clamp(clip.outSec + deltaSec, clip.inSec + MIN_CLIP, mediaDuration)
  return { ...clip, outSec }
}
