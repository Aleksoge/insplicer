import { describe, it, expect } from 'vitest'
import { parseProgress } from './run'

describe('parseProgress', () => {
  it('берёт последнее out_time', () => {
    const chunk = 'frame=10\nout_time=00:00:01.500000\nprogress=continue\nout_time=00:00:02.250000\n'
    expect(parseProgress(chunk)).toBeCloseTo(2.25)
  })
  it('нет данных → null', () => {
    expect(parseProgress('frame=1\nfps=0\n')).toBeNull()
  })
  it('часы учитываются', () => {
    expect(parseProgress('out_time=01:02:03.000000')).toBeCloseTo(3723)
  })
})
