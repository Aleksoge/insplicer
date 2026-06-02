import { useMemo } from 'react'
import { Plus, FolderOpen, Film } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { Button, EmptyState, IconButton, cn } from '@/components/ui'
import { useImport, useFileDrop } from '@/hooks/useDropFiles'
import { MediaCard } from './MediaCard'
import styles from './MediaLibrary.module.css'

export function MediaLibrary() {
  const mediaById = useStore((s) => s.project.mediaById)
  const media = useMemo(() => Object.values(mediaById), [mediaById])
  const importPaths = useImport()
  const { over, handlers } = useFileDrop(importPaths)

  const openDialog = async (): Promise<void> => {
    const paths = await window.api.openFiles()
    if (paths.length) await importPaths(paths)
  }

  return (
    <div className={cn(styles.lib, over && styles.over)} {...handlers}>
      <div className={styles.head}>
        <span className={styles.title}>Медиа</span>
        <IconButton label="Добавить видео" size="sm" onClick={openDialog}>
          <Plus size={18} />
        </IconButton>
      </div>

      <div className={styles.list}>
        {media.length === 0 ? (
          <EmptyState
            compact
            icon={<Film size={28} />}
            title="Нет файлов"
            hint="Перетащите видео сюда или нажмите +"
            action={
              <Button size="sm" variant="secondary" iconLeft={<FolderOpen size={16} />} onClick={openDialog}>
                Выбрать
              </Button>
            }
          />
        ) : (
          media.map((m) => <MediaCard key={m.id} media={m} />)
        )}
      </div>

      {over && <div className={styles.dropHint}>Отпустите, чтобы добавить</div>}
    </div>
  )
}
