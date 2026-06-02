import { describe, it, expect } from 'vitest'
import { splitAt } from './split'
import type { ClipLike } from './timeline'

const base: ClipLike = { id: 'a', trackId: 't1', inSec: 2, outSec: 8, startSec: 4 } // dur 6

describe('splitAt', () => {
  it('делит на две части, суммарно равно исходнику', () => {
    const r = splitAt(base, 2)
    expect(r).not.toBeNull()
    const [l, rr] = r!
    expect(l.inSec).toBe(2)
    expect(l.outSec).toBeCloseTo(4)
    expect(rr.inSec).toBeCloseTo(4)
    expect(rr.outSec).toBe(8)
    expect(rr.id).not.toBe('a')
    expect(rr.startSec).toBeCloseTo(6) // 4 + 2
  })

  it('у края возвращает null', () => {
    expect(splitAt(base, 0.01)).toBeNull()
    expect(splitAt(base, 5.99)).toBeNull()
  })
})
