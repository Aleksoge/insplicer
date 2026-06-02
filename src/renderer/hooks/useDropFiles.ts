import { useCallback, useState, type DragEvent } from 'react'
import { useStore } from '@/store/useStore'
import { newId } from '@/domain/id'

/** Импортирует файлы по путям: probe → медиатека → асинхронная миниатюра. Возвращает id новых медиа. */
export function useImport(): (paths: string[]) => Promise<string[]> {
  const addMedia = useStore((s) => s.addMedia)
  const setMediaThumb = useStore((s) => s.setMediaThumb)
  return useCallback(
    async (paths) => {
      const existing = new Set(Object.values(useStore.getState().project.mediaById).map((m) => m.filePath))
      const ids: string[] = []
      for (const filePath of paths) {
        if (existing.has(filePath)) continue
        existing.add(filePath)
        const name = filePath.split(/[\\/]/).pop() ?? filePath
        try {
          const meta = await window.api.probe(filePath)
          const id = newId('media')
          addMedia({ id, filePath, name, ...meta, thumbUrl: null })
          ids.push(id)
          void window.api
            .getThumbnail(filePath, Math.min(1, meta.durationSec / 2))
            .then((t) => setMediaThumb(id, t))
            .catch(() => {})
        } catch (err) {
          console.error('Не удалось прочитать файл', filePath, err)
          useStore.getState().addToast(`Не удалось добавить: ${name}`, 'error')
        }
      }
      return ids
    },
    [addMedia, setMediaThumb],
  )
}

export interface FileDropResult {
  over: boolean
  handlers: {
    onDragOver: (e: DragEvent) => void
    onDragLeave: (e: DragEvent) => void
    onDrop: (e: DragEvent) => void
  }
}

/** Подключает нативный drag-n-drop файлов из ОС к элементу. */
export function useFileDrop(onPaths: (paths: string[]) => void): FileDropResult {
  const [over, setOver] = useState(false)
  return {
    over,
    handlers: {
      onDragOver: (e) => {
        e.preventDefault()
        setOver(true)
      },
      onDragLeave: (e) => {
        e.preventDefault()
        setOver(false)
      },
      onDrop: (e) => {
        e.preventDefault()
        setOver(false)
        const paths = Array.from(e.dataTransfer.files)
          .map((f) => window.api.pathForFile(f))
          .filter(Boolean)
        if (paths.length) onPaths(paths)
      },
    },
  }
}
