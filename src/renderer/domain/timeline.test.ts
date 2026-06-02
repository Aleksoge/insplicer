import { describe, it, expect } from 'vitest'
import { flattenOrder, totalDuration, globalToLocal, localToGlobal, type ClipLike } from './timeline'

const c = (id: string, trackId: string, inSec: number, outSec: number, startSec: number): ClipLike => ({
  id,
  trackId,
  inSec,
  outSec,
  startSec,
})
const TRACKS = ['t1', 't2']

describe('flattenOrder', () => {
  it('пустой вход', () => {
    expect(flattenOrder([], TRACKS)).toEqual([])
  })

  it('сортирует по startSec, тай-брейк — верхняя дорожка раньше', () => {
    const clips = [
      c('b', 't1', 0, 5, 10), // start 10, dur 5
      c('a', 't1', 0, 10, 0), // start 0,  dur 10
      c('x', 't2', 0, 8, 0), // start 0,  dur 8, дорожка t2 → после a
    ]
    const o = flattenOrder(clips, TRACKS)
    expect(o.map((x) => x.clip.id)).toEqual(['a', 'x', 'b'])
    expect(o.map((x) => x.order)).toEqual([1, 2, 3])
    expect(o.map((x) => x.globalStartSec)).toEqual([0, 10, 18])
  })
})

describe('totalDuration', () => {
  it('сумма длительностей', () => {
    expect(totalDuration([c('a', 't1', 2, 5, 0), c('b', 't1', 0, 3, 0)])).toBe(6)
  })
})

describe('globalToLocal / localToGlobal', () => {
  const clips = [c('a', 't1', 1, 6, 0), c('b', 't1', 0, 4, 5)] // dur 5 и 4 → a@0, b@5
  const o = flattenOrder(clips, TRACKS)

  it('маппит глобальное время в исходное (clip a)', () => {
    const r = globalToLocal(o, 2)!
    expect(r.clip.id).toBe('a')
    expect(r.localSec).toBeCloseTo(2)
    expect(r.sourceSec).toBeCloseTo(3) // inSec 1 + 2
  })

  it('второй клип', () => {
    const r = globalToLocal(o, 6)!
    expect(r.clip.id).toBe('b')
    expect(r.localSec).toBeCloseTo(1)
    expect(r.sourceSec).toBeCloseTo(1)
  })

  it('round-trip local→global', () => {
    expect(localToGlobal(o, 'b', 1)).toBeCloseTo(6)
  })

  it('кламп за границей', () => {
    const r = globalToLocal(o, 999)!
    expect(r.clip.id).toBe('b')
    expect(r.localSec).toBeCloseTo(4)
  })

  it('пустой ordered → null', () => {
    expect(globalToLocal([], 1)).toBeNull()
  })
})
