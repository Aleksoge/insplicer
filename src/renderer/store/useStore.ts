import { create } from 'zustand'
import { temporal } from 'zundo'
import type { MediaItem, ExportProgress } from '@shared/types'
import { newId } from '@/domain/id'
import { sequence } from '@/domain/ripple'
import { flattenOrder, globalToLocal, totalDuration } from '@/domain/timeline'
import { trimLeft, trimRight } from '@/domain/trim'
import { splitAt } from '@/domain/split'

export interface Clip {
  id: string
  mediaId: string
  inSec: number
  outSec: number
  startSec: number // глобальное начало в склеенной ленте (тайлится встык)
  trackId: string // строка для визуальной раскладки
}

export interface Track {
  id: string
  name: string
}

export interface ProjectState {
  canvas: { width: number; height: number; fps: number }
  tracks: Track[] // длина 2, порядок = сверху вниз
  mediaById: Record<string, MediaItem>
  clipsById: Record<string, Clip>
}

export type Theme = 'dark' | 'light'

export type ExportStatus =
  | { state: 'idle' }
  | { state: 'running'; ratio: number; etaSec?: number; phase?: 'encode' | 'upload' }
  | { state: 'done'; outPath?: string; link?: string }
  | { state: 'error'; error: string }

export interface State {
  project: ProjectState
  ui: { selectedClipId: string | null; zoom: number; asideWidth: number; dockHeight: number } // zoom = px на секунду
  player: { currentSec: number; playing: boolean; volume: number; muted: boolean }
  exportStatus: ExportStatus
  theme: Theme
  mediaThumbs: Record<string, string> // вне project → не попадает в историю undo
  toasts: { id: string; message: string; kind: 'error' | 'info' }[]

  // медиа
  addMedia: (item: MediaItem) => void
  setMediaThumb: (id: string, url: string) => void
  removeMedia: (id: string) => void
  // уведомления
  addToast: (message: string, kind?: 'error' | 'info') => void
  removeToast: (id: string) => void
  // клипы
  addClipFromMedia: (mediaId: string, trackId: string, atIndex?: number) => void
  addClipsFromMedia: (mediaIds: string[], trackId: string) => void
  moveClip: (clipId: string, toTrackId: string, toIndex: number) => void
  swapTracks: () => void
  trimClip: (clipId: string, edge: 'left' | 'right', deltaSec: number) => void
  splitAtPlayhead: () => void
  removeClip: (clipId: string) => void
  removeSelected: () => void
  select: (clipId: string | null) => void
  setZoom: (zoom: number) => void
  setAsideWidth: (px: number) => void
  setDockHeight: (px: number) => void
  // плеер
  play: () => void
  pause: () => void
  togglePlay: () => void
  setCurrentSec: (sec: number) => void
  setVolume: (v: number) => void
  toggleMute: () => void
  // тема / экспорт
  setTheme: (theme: Theme) => void
  setExportProgress: (p: ExportProgress) => void
  setExportStatus: (s: ExportStatus) => void
}

const TRACK_1 = 'track-1'
const TRACK_2 = 'track-2'

function initialProject(): ProjectState {
  return {
    canvas: { width: 1920, height: 1080, fps: 30 },
    tracks: [
      { id: TRACK_1, name: 'Дорожка 1' },
      { id: TRACK_2, name: 'Дорожка 2' },
    ],
    mediaById: {},
    clipsById: {},
  }
}

function trackIndexOf(project: ProjectState, trackId: string): number {
  const i = project.tracks.findIndex((t) => t.id === trackId)
  return i === -1 ? project.tracks.length : i
}

/** Все клипы в глобальном порядке: по startSec, при равенстве — верхняя дорожка раньше. */
function orderedAll(project: ProjectState): Clip[] {
  return Object.values(project.clipsById).sort(
    (a, b) => a.startSec - b.startSec || trackIndexOf(project, a.trackId) - trackIndexOf(project, b.trackId),
  )
}

/** Тайлит массив клипов встык глобально (порядок массива = порядок ленты) и собирает clipsById. */
function commit(order: Clip[]): Record<string, Clip> {
  const result: Record<string, Clip> = {}
  for (const c of sequence(order)) result[c.id] = c
  return result
}

function insertAt<T>(arr: T[], index: number, item: T): T[] {
  const i = Math.max(0, Math.min(index, arr.length))
  return [...arr.slice(0, i), item, ...arr.slice(i)]
}

function makeClip(media: MediaItem, trackId: string): Clip {
  return { id: newId('clip'), mediaId: media.id, inSec: 0, outSec: media.durationSec, startSec: 0, trackId }
}

function clampCurrent(project: ProjectState, sec: number): number {
  return Math.min(Math.max(0, sec), totalDuration(Object.values(project.clipsById)))
}

export const useStore = create<State>()(
  temporal(
    (set, get) => ({
      project: initialProject(),
      ui: { selectedClipId: null, zoom: 80, asideWidth: 280, dockHeight: 300 },
      player: { currentSec: 0, playing: false, volume: 1, muted: false },
      exportStatus: { state: 'idle' },
      theme: 'dark',
      mediaThumbs: {},
      toasts: [],

      addMedia: (item) =>
        set((s) => ({ project: { ...s.project, mediaById: { ...s.project.mediaById, [item.id]: item } } })),

      setMediaThumb: (id, url) => set((s) => ({ mediaThumbs: { ...s.mediaThumbs, [id]: url } })),

      addToast: (message, kind = 'info') =>
        set((s) => ({ toasts: [...s.toasts, { id: newId('toast'), message, kind }] })),
      removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      removeMedia: (id) =>
        set((s) => {
          const mediaById = { ...s.project.mediaById }
          delete mediaById[id]
          const mediaThumbs = { ...s.mediaThumbs }
          delete mediaThumbs[id]
          const order = orderedAll(s.project).filter((c) => c.mediaId !== id)
          return { project: { ...s.project, mediaById, clipsById: commit(order) }, mediaThumbs }
        }),

      addClipFromMedia: (mediaId, trackId, atIndex) =>
        set((s) => {
          const media = s.project.mediaById[mediaId]
          if (!media) return {}
          const clip = makeClip(media, trackId)
          const order = orderedAll(s.project)
          const next = atIndex == null ? [...order, clip] : insertAt(order, atIndex, clip)
          return { project: { ...s.project, clipsById: commit(next) }, ui: { ...s.ui, selectedClipId: clip.id } }
        }),

      addClipsFromMedia: (mediaIds, trackId) =>
        set((s) => {
          const news = mediaIds
            .map((id) => s.project.mediaById[id])
            .filter((m): m is MediaItem => Boolean(m))
            .map((m) => makeClip(m, trackId))
          if (news.length === 0) return {}
          return { project: { ...s.project, clipsById: commit([...orderedAll(s.project), ...news]) } }
        }),

      moveClip: (clipId, toTrackId, toIndex) =>
        set((s) => {
          const clip = s.project.clipsById[clipId]
          if (!clip) return {}
          const without = orderedAll(s.project).filter((c) => c.id !== clipId)
          const next = insertAt(without, toIndex, { ...clip, trackId: toTrackId })
          return { project: { ...s.project, clipsById: commit(next) } }
        }),

      swapTracks: () => set((s) => ({ project: { ...s.project, tracks: [...s.project.tracks].reverse() } })),

      trimClip: (clipId, edge, deltaSec) =>
        set((s) => {
          const clip = s.project.clipsById[clipId]
          if (!clip) return {}
          const media = s.project.mediaById[clip.mediaId]
          const md = media?.durationSec ?? clip.outSec
          const next = edge === 'left' ? trimLeft(clip, deltaSec) : trimRight(clip, deltaSec, md)
          const order = orderedAll(s.project).map((c) => (c.id === clipId ? next : c))
          return { project: { ...s.project, clipsById: commit(order) } }
        }),

      splitAtPlayhead: () =>
        set((s) => {
          const trackIds = s.project.tracks.map((t) => t.id)
          const ordered = flattenOrder(Object.values(s.project.clipsById), trackIds)
          const hit = globalToLocal(ordered, s.player.currentSec)
          if (!hit) return {}
          const clip = s.project.clipsById[hit.clip.id]
          if (!clip) return {}
          const res = splitAt(clip, hit.localSec)
          if (!res) return {}
          const [left, right] = res
          const order = orderedAll(s.project).flatMap((c) => (c.id === clip.id ? [left, right] : [c]))
          return { project: { ...s.project, clipsById: commit(order) }, ui: { ...s.ui, selectedClipId: right.id } }
        }),

      removeClip: (clipId) =>
        set((s) => {
          if (!s.project.clipsById[clipId]) return {}
          const order = orderedAll(s.project).filter((c) => c.id !== clipId)
          const selectedClipId = s.ui.selectedClipId === clipId ? null : s.ui.selectedClipId
          return { project: { ...s.project, clipsById: commit(order) }, ui: { ...s.ui, selectedClipId } }
        }),

      removeSelected: () => {
        const id = get().ui.selectedClipId
        if (id) get().removeClip(id)
      },

      select: (clipId) => set((s) => ({ ui: { ...s.ui, selectedClipId: clipId } })),
      setZoom: (zoom) => set((s) => ({ ui: { ...s.ui, zoom: Math.min(400, Math.max(4, zoom)) } })),
      setAsideWidth: (px) => set((s) => ({ ui: { ...s.ui, asideWidth: Math.min(560, Math.max(200, px)) } })),
      setDockHeight: (px) => set((s) => ({ ui: { ...s.ui, dockHeight: Math.min(900, Math.max(140, px)) } })),

      play: () => set((s) => ({ player: { ...s.player, playing: true } })),
      pause: () => set((s) => ({ player: { ...s.player, playing: false } })),
      togglePlay: () => set((s) => ({ player: { ...s.player, playing: !s.player.playing } })),
      setCurrentSec: (sec) => set((s) => ({ player: { ...s.player, currentSec: clampCurrent(s.project, sec) } })),
      setVolume: (v) => set((s) => ({ player: { ...s.player, volume: Math.min(1, Math.max(0, v)), muted: v === 0 } })),
      toggleMute: () => set((s) => ({ player: { ...s.player, muted: !s.player.muted } })),

      setTheme: (theme) =>
        set(() => {
          if (typeof document !== 'undefined') document.documentElement.dataset.theme = theme
          if (typeof window !== 'undefined') void window.api?.storeSet('theme', theme)
          return { theme }
        }),

      setExportProgress: (p) =>
        set(() => ({ exportStatus: { state: 'running', ratio: p.ratio, etaSec: p.etaSec, phase: p.phase } })),
      setExportStatus: (status) => set(() => ({ exportStatus: status })),
    }),
    {
      limit: 100,
      partialize: (s) => ({ project: s.project }),
      equality: (a, b) => a.project === b.project,
    },
  ),
)
