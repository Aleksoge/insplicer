import { newId } from './id'
import { MIN_CLIP } from './trim'
import type { ClipLike } from './timeline'

/**
 * Делит клип в точке localSec (смещение внутри обрезанного клипа).
 * Возвращает [левый, правый] или null, если разрез слишком близко к краю.
 * Правый получает новый id и startSec = startSec + localSec (остаётся следом).
 */
export function splitAt<T extends ClipLike>(clip: T, localSec: number): [T, T] | null {
  const duration = clip.outSec - clip.inSec
  if (localSec <= MIN_CLIP || localSec >= duration - MIN_CLIP) return null

  const cut = clip.inSec + localSec
  const left: T = { ...clip, outSec: cut }
  const right: T = { ...clip, id: newId('clip'), inSec: cut, startSec: clip.startSec + localSec }
  return [left, right]
}
