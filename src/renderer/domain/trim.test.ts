import { describe, it, expect } from 'vitest'
import { trimLeft, trimRight, MIN_CLIP } from './trim'
import type { ClipLike } from './timeline'

const base: ClipLike = { id: 'a', trackId: 't1', inSec: 2, outSec: 8, startSec: 0 }

describe('trimLeft', () => {
  it('двигает точку входа вправо', () => {
    expect(trimLeft(base, 1).inSec).toBeCloseTo(3)
  })
  it('не уходит ниже 0', () => {
    expect(trimLeft(base, -10).inSec).toBe(0)
  })
  it('не пересекает out (мин. длина)', () => {
    expect(trimLeft(base, 100).inSec).toBeCloseTo(8 - MIN_CLIP)
  })
})

describe('trimRight', () => {
  it('двигает точку выхода', () => {
    expect(trimRight(base, -1, 20).outSec).toBeCloseTo(7)
  })
  it('не превышает длительность исходника', () => {
    expect(trimRight(base, 100, 12).outSec).toBe(12)
  })
  it('не пересекает in (мин. длина)', () => {
    expect(trimRight(base, -100, 20).outSec).toBeCloseTo(2 + MIN_CLIP)
  })
})
