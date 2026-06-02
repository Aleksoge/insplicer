import { describe, it, expect } from 'vitest'
import { resolveBinary, unpacked } from './locate'

describe('resolveBinary', () => {
  it('env побеждает', () => {
    expect(resolveBinary({ envPath: '/custom/ffmpeg', staticPath: '/static/ffmpeg', fallback: 'ffmpeg' })).toBe(
      '/custom/ffmpeg',
    )
  })
  it('static при отсутствии env', () => {
    expect(resolveBinary({ staticPath: '/static/ffmpeg', fallback: 'ffmpeg' })).toBe('/static/ffmpeg')
  })
  it('fallback при отсутствии обоих', () => {
    expect(resolveBinary({ staticPath: null, fallback: 'ffmpeg' })).toBe('ffmpeg')
  })
})

describe('unpacked', () => {
  it('переписывает asar-путь', () => {
    expect(unpacked('/a/app.asar/node_modules/x/ffmpeg.exe')).toBe('/a/app.asar.unpacked/node_modules/x/ffmpeg.exe')
  })
})
