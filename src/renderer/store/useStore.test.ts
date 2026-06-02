import { describe, it, expect, beforeEach } from 'vitest'
import { useStore } from './useStore'
import type { MediaItem } from '@shared/types'

const media = (id: string, dur: number): MediaItem => ({
  id,
  filePath: `${id}.mp4`,
  name: id,
  durationSec: dur,
  width: 1920,
  height: 1080,
  fps: 30,
  hasAudio: true,
  codec: 'h264',
  thumbUrl: null,
})

function reset(): void {
  useStore.setState({
    project: {
      canvas: { width: 1920, height: 1080, fps: 30 },
      tracks: [
        { id: 'track-1', name: 'Д1' },
        { id: 'track-2', name: 'Д2' },
      ],
      mediaById: {},
      clipsById: {},
    },
    ui: { selectedClipId: null, zoom: 80, asideWidth: 280, dockHeight: 300 },
    player: { currentSec: 0, playing: false, volume: 1, muted: false },
    exportStatus: { state: 'idle' },
    mediaThumbs: {},
    toasts: [],
  })
  useStore.temporal.getState().clear()
}

describe('store', () => {
  beforeEach(reset)

  it('добавляет медиа и клип на дорожку', () => {
    const s = useStore.getState()
    s.addMedia(media('m1', 10))
    s.addClipFromMedia('m1', 'track-1')
    const clips = Object.values(useStore.getState().project.clipsById)
    expect(clips).toHaveLength(1)
    expect(clips[0]!.outSec).toBe(10)
    expect(clips[0]!.startSec).toBe(0)
  })

  it('два клипа ложатся встык', () => {
    const s = useStore.getState()
    s.addMedia(media('m1', 4))
    s.addMedia(media('m2', 6))
    s.addClipFromMedia('m1', 'track-1')
    s.addClipFromMedia('m2', 'track-1')
    const clips = Object.values(useStore.getState().project.clipsById).sort((a, b) => a.startSec - b.startSec)
    expect(clips.map((c) => c.startSec)).toEqual([0, 4])
  })

  it('разрез по плейхеду делит клип на два', () => {
    const s = useStore.getState()
    s.addMedia(media('m1', 10))
    s.addClipFromMedia('m1', 'track-1')
    s.setCurrentSec(3)
    s.splitAtPlayhead()
    expect(Object.values(useStore.getState().project.clipsById)).toHaveLength(2)
  })

  it('undo возвращает прошлое состояние', () => {
    const s = useStore.getState()
    s.addMedia(media('m1', 10))
    s.addClipFromMedia('m1', 'track-1')
    expect(Object.values(useStore.getState().project.clipsById)).toHaveLength(1)
    useStore.temporal.getState().undo()
    expect(Object.values(useStore.getState().project.clipsById)).toHaveLength(0)
  })

  it('swapTracks меняет порядок дорожек', () => {
    const s = useStore.getState()
    const before = useStore.getState().project.tracks.map((t) => t.id)
    s.swapTracks()
    const after = useStore.getState().project.tracks.map((t) => t.id)
    expect(after).toEqual([...before].reverse())
  })
})
