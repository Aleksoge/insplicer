import { describe, it, expect } from 'vitest'
import { parseProbeJson, parseFps } from './probe'

describe('parseFps', () => {
  it('NTSC дробь', () => {
    expect(parseFps('30000/1001')).toBeCloseTo(29.97, 2)
  })
  it('целочисленная', () => {
    expect(parseFps('25/1')).toBe(25)
  })
  it('пусто/ноль', () => {
    expect(parseFps('0/0')).toBe(0)
    expect(parseFps(undefined)).toBe(0)
  })
})

describe('parseProbeJson', () => {
  it('видео + аудио', () => {
    const meta = parseProbeJson({
      streams: [
        { codec_type: 'video', codec_name: 'h264', width: 1920, height: 1080, avg_frame_rate: '30/1' },
        { codec_type: 'audio', codec_name: 'aac' },
      ],
      format: { duration: '12.5' },
    })
    expect(meta).toEqual({ durationSec: 12.5, width: 1920, height: 1080, fps: 30, hasAudio: true, codec: 'h264' })
  })
  it('видео без аудио, fps из r_frame_rate', () => {
    const meta = parseProbeJson({
      streams: [{ codec_type: 'video', width: 640, height: 480, r_frame_rate: '24/1' }],
      format: { duration: '3' },
    })
    expect(meta.hasAudio).toBe(false)
    expect(meta.fps).toBe(24)
  })
})
