import { useMemo } from 'react'
import { useStore as useZustandStore } from 'zustand'
import { useStore, type Clip } from './useStore'
import { flattenOrder, totalDuration, type OrderedClip } from '@/domain/timeline'

/** Производный порядок воспроизведения (мемоизирован по clipsById/tracks). */
export function useOrderedClips(): OrderedClip<Clip>[] {
  const clipsById = useStore((s) => s.project.clipsById)
  const tracks = useStore((s) => s.project.tracks)
  return useMemo(
    () => flattenOrder(Object.values(clipsById), tracks.map((t) => t.id)),
    [clipsById, tracks],
  )
}

export function useTotalDuration(): number {
  const clipsById = useStore((s) => s.project.clipsById)
  return useMemo(() => totalDuration(Object.values(clipsById)), [clipsById])
}

export function useSelectedClip(): Clip | null {
  return useStore((s) => (s.ui.selectedClipId ? s.project.clipsById[s.ui.selectedClipId] ?? null : null))
}

export interface UndoRedo {
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
}

export function useUndoRedo(): UndoRedo {
  const past = useZustandStore(useStore.temporal, (s) => s.pastStates.length)
  const future = useZustandStore(useStore.temporal, (s) => s.futureStates.length)
  return {
    undo: () => useStore.temporal.getState().undo(),
    redo: () => useStore.temporal.getState().redo(),
    canUndo: past > 0,
    canRedo: future > 0,
  }
}
