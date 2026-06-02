import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useOrderedClips, useTotalDuration } from '@/store/selectors'
import { formatTimecode } from '@/domain/time'
import { IconButton, Slider } from '@/components/ui'
import styles from './Transport.module.css'

export function Transport() {
  const playing = useStore((s) => s.player.playing)
  const togglePlay = useStore((s) => s.togglePlay)
  const currentSec = useStore((s) => s.player.currentSec)
  const setCurrentSec = useStore((s) => s.setCurrentSec)
  const volume = useStore((s) => s.player.volume)
  const muted = useStore((s) => s.player.muted)
  const setVolume = useStore((s) => s.setVolume)
  const toggleMute = useStore((s) => s.toggleMute)
  const fps = useStore((s) => s.project.canvas.fps)
  const ordered = useOrderedClips()
  const total = useTotalDuration()

  const jumpClip = (dir: 1 | -1): void => {
    const bounds = ordered.map((o) => o.globalStartSec)
    if (dir > 0) setCurrentSec(bounds.find((b) => b > currentSec + 0.001) ?? total)
    else setCurrentSec([...bounds].reverse().find((b) => b < currentSec - 0.001) ?? 0)
  }

  return (
    <div className={styles.transport}>
      <div className={styles.controls}>
        <IconButton label="Предыдущий клип" onClick={() => jumpClip(-1)}>
          <SkipBack size={18} />
        </IconButton>
        <IconButton
          label={playing ? 'Пауза (Пробел)' : 'Воспроизвести (Пробел)'}
          onClick={togglePlay}
          className={styles.play}
        >
          {playing ? <Pause size={20} /> : <Play size={20} />}
        </IconButton>
        <IconButton label="Следующий клип" onClick={() => jumpClip(1)}>
          <SkipForward size={18} />
        </IconButton>
      </div>

      <span className={styles.time}>
        {formatTimecode(currentSec, { frames: fps })} <span className={styles.total}>/ {formatTimecode(total)}</span>
      </span>

      <div className={styles.scrub}>
        <Slider
          ariaLabel="Позиция воспроизведения"
          min={0}
          max={Math.max(total, 0.001)}
          step={0.01}
          value={Math.min(currentSec, total)}
          onValueChange={setCurrentSec}
        />
      </div>

      <IconButton label={muted ? 'Включить звук' : 'Выключить звук'} onClick={toggleMute}>
        {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </IconButton>
      <div className={styles.vol}>
        <Slider ariaLabel="Громкость" min={0} max={1} step={0.01} value={muted ? 0 : volume} onValueChange={setVolume} />
      </div>
    </div>
  )
}
