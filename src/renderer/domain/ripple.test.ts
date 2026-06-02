import { describe, it, expect } from 'vitest'
import { relayout, sequence } from './ripple'
import type { ClipLike } from './timeline'

const c = (id: string, inSec: number, outSec: number, startSec: number): ClipLike => ({
  id,
  trackId: 't1',
  inSec,
  outSec,
  startSec,
})

describe('sequence', () => {
  it('раскладывает встык в порядке массива', () => {
    const out = sequence([c('a', 0, 3, 99), c('b', 0, 2, 99)])
    expect(out.map((x) => x.id)).toEqual(['a', 'b'])
    expect(out.map((x) => x.startSec)).toEqual([0, 3])
  })
})

describe('relayout', () => {
  it('убирает дыры, сохраняя порядок по startSec', () => {
    const out = relayout([c('a', 0, 3, 10), c('b', 0, 2, 0)])
    expect(out.map((x) => x.id)).toEqual(['b', 'a'])
    expect(out.map((x) => x.startSec)).toEqual([0, 2])
  })
})
