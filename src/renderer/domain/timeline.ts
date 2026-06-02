/**
 * Единственное «правило истины» о порядке воспроизведения и склейки.
 *
 * Все клипы обеих дорожек сортируются по (startSec, индекс дорожки) и
 * склеиваются встык в этом порядке. Горизонталь задаёт ПОРЯДОК, а не
 * абсолютное время на выходе (дыр и наложений в итоговом ролике нет).
 */

export interface ClipLike {
  id: string
  trackId: string
  inSec: number
  outSec: number
  startSec: number
}

export interface OrderedClip<T extends ClipLike = ClipLike> {
  clip: T
  /** 1-based позиция в итоговой последовательности (для бейджей на клипах). */
  order: number
  /** Накопленное время начала клипа в склеенном ролике. */
  globalStartSec: number
  durationSec: number
}

export function clipDuration(c: ClipLike): number {
  return Math.max(0, c.outSec - c.inSec)
}

export function flattenOrder<T extends ClipLike>(clips: T[], trackIds: string[]): OrderedClip<T>[] {
  const trackIndex = (id: string): number => {
    const i = trackIds.indexOf(id)
    return i === -1 ? trackIds.length : i
  }

  const sorted = [...clips].sort((a, b) => {
    if (a.startSec !== b.startSec) return a.startSec - b.startSec
    if (trackIndex(a.trackId) !== trackIndex(b.trackId)) return trackIndex(a.trackId) - trackIndex(b.trackId)
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })

  let acc = 0
  return sorted.map((clip, i) => {
    const durationSec = clipDuration(clip)
    const out: OrderedClip<T> = { clip, order: i + 1, globalStartSec: acc, durationSec }
    acc += durationSec
    return out
  })
}

export function totalDuration(clips: ClipLike[]): number {
  return clips.reduce((sum, c) => sum + clipDuration(c), 0)
}

export interface PlayheadHit<T extends ClipLike = ClipLike> {
  clip: T
  /** Смещение внутри обрезанного клипа, 0..durationSec. */
  localSec: number
  /** Время для seek в исходном <video>: clip.inSec + localSec. */
  sourceSec: number
}

export function globalToLocal<T extends ClipLike>(
  ordered: OrderedClip<T>[],
  t: number,
): PlayheadHit<T> | null {
  if (ordered.length === 0) return null
  const last = ordered[ordered.length - 1]!
  const total = last.globalStartSec + last.durationSec
  const clamped = Math.min(Math.max(0, t), total)

  let target = last
  for (const o of ordered) {
    if (clamped < o.globalStartSec + o.durationSec) {
      target = o
      break
    }
  }
  const localSec = Math.min(Math.max(0, clamped - target.globalStartSec), target.durationSec)
  return { clip: target.clip, localSec, sourceSec: target.clip.inSec + localSec }
}

export function localToGlobal(ordered: OrderedClip[], clipId: string, localSec: number): number | null {
  const o = ordered.find((x) => x.clip.id === clipId)
  if (!o) return null
  return o.globalStartSec + Math.min(Math.max(0, localSec), o.durationSec)
}
