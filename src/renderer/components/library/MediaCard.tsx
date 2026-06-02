import { Trash2, Film, VolumeX } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { formatTimecode } from '@/domain/time'
import { IconButton } from '@/components/ui'
import { MEDIA_DND } from '@/components/timeline/coords'
import type { MediaItem } from '@shared/types'
import styles from './MediaCard.module.css'

export function MediaCard({ media }: { media: MediaItem }) {
  const thumb = useStore((s) => s.mediaThumbs[media.id])
  const removeMedia = useStore((s) => s.removeMedia)
  const addClipsFromMedia = useStore((s) => s.addClipsFromMedia)
  const tracks = useStore((s) => s.project.tracks)

  return (
    <div
      className={styles.card}
      role="button"
      tabIndex={0}
      title="Перетащите на дорожку · двойной клик — добавить"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(MEDIA_DND, media.id)
        e.dataTransfer.effectAllowed = 'copy'
      }}
      onDoubleClick={() => addClipsFromMedia([media.id], tracks[0]!.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') addClipsFromMedia([media.id], tracks[0]!.id)
      }}
    >
      <div className={styles.thumb}>
        {thumb ? <img src={thumb} alt="" /> : <Film className={styles.placeholder} size={20} />}
        <span className={styles.dur}>{formatTimecode(media.durationSec)}</span>
      </div>
      <div className={styles.meta}>
        <span className={styles.name} title={media.name}>
          {media.name}
        </span>
        <span className={styles.sub}>
          {media.width}×{media.height}
          {!media.hasAudio && <VolumeX size={12} aria-label="без звука" className={styles.mute} />}
        </span>
      </div>
      <IconButton
        label="Убрать из медиатеки"
        size="sm"
        tone="danger"
        className={styles.del}
        onClick={(e) => {
          e.stopPropagation()
          removeMedia(media.id)
        }}
      >
        <Trash2 size={15} />
      </IconButton>
    </div>
  )
}
