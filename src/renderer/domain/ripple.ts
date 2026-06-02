import { clipDuration, type ClipLike } from './timeline'

/**
 * Раскладывает клипы встык в ПОРЯДКЕ массива (порядок не меняется):
 * startSec[i] = сумма длительностей предыдущих. Основной инструмент магнитной дорожки.
 */
export function sequence<T extends ClipLike>(clips: T[]): T[] {
  let acc = 0
  return clips.map((c) => {
    const next: T = { ...c, startSec: acc }
    acc += clipDuration(c)
    return next
  })
}

/** То же, но порядок берётся из текущего startSec (убирает дыры, сохраняя расстановку). */
export function relayout<T extends ClipLike>(clipsOnTrack: T[]): T[] {
  return sequence([...clipsOnTrack].sort((a, b) => a.startSec - b.startSec))
}
