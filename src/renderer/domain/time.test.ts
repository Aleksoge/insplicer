import { describe, it, expect } from 'vitest'
import { formatTimecode } from './time'

describe('formatTimecode', () => {
  it('базовые случаи', () => {
    expect(formatTimecode(0)).toBe('0:00')
    expect(formatTimecode(63.5)).toBe('1:03')
    expect(formatTimecode(3661)).toBe('1:01:01')
  })
  it('отрицательное и нечисло клампятся к нулю', () => {
    expect(formatTimecode(-5)).toBe('0:00')
    expect(formatTimecode(Number.NaN)).toBe('0:00')
  })
  it('с кадрами', () => {
    expect(formatTimecode(3.5, { frames: 30 })).toBe('0:03.15')
  })
})
