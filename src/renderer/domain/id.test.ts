import { describe, it, expect } from 'vitest'
import { newId } from './id'

describe('newId', () => {
  it('уникальный и с префиксом', () => {
    const a = newId('clip')
    const b = newId('clip')
    expect(a).not.toBe(b)
    expect(a.startsWith('clip_')).toBe(true)
  })
})
