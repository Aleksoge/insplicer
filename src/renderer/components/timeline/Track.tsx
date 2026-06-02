import type { OrderedClip } from '@/domain/timeline'
import type { Clip as ClipModel, Track as TrackModel } from '@/store/useStore'
import { Clip } from './Clip'
import styles from './Track.module.css'

interface Props {
  track: TrackModel
  clips: OrderedClip<ClipModel>[]
  zoom: number
  onMove: (clipId: string, clientX: number, clientY: number) => void
}

export function Track({ track, clips, zoom, onMove }: Props) {
  return (
    <div className={styles.track} data-track={track.id}>
      {clips.map((o) => (
        <Clip key={o.clip.id} ordered={o} zoom={zoom} onMove={onMove} />
      ))}
    </div>
  )
}
