import { useEffect } from 'react'
import { useStore } from '@/store/useStore'

/** Глобальные горячие клавиши редактора (не срабатывают в полях ввода). */
export function useShortcuts(onExport?: () => void): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return

      const st = useStore.getState()
      const fps = st.project.canvas.fps || 30
      const ctrl = e.ctrlKey || e.metaKey

      if (e.code === 'Space') {
        e.preventDefault()
        st.togglePlay()
      } else if (ctrl && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        st.splitAtPlayhead()
      } else if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) useStore.temporal.getState().redo()
        else useStore.temporal.getState().undo()
      } else if (ctrl && e.key.toLowerCase() === 'e') {
        e.preventDefault()
        onExport?.()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        st.removeSelected()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        st.setCurrentSec(st.player.currentSec - (e.shiftKey ? 1 : 1 / fps))
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        st.setCurrentSec(st.player.currentSec + (e.shiftKey ? 1 : 1 / fps))
      } else if (e.key === 'Home') {
        e.preventDefault()
        st.setCurrentSec(0)
      } else if (e.key === 'End') {
        e.preventDefault()
        st.setCurrentSec(Number.MAX_SAFE_INTEGER)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onExport])
}
