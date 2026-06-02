import { MonitorPlay, Play } from 'lucide-react'
import { useOrderedClips } from '@/store/selectors'
import { useStore } from '@/store/useStore'
import { usePlayer } from '@/hooks/usePlayer'
import { EmptyState } from '@/components/ui'
import { Transport } from './Transport'
import styles from './Preview.module.css'

export function Preview() {
  const ordered = useOrderedClips()
  const playing = useStore((s) => s.player.playing)
  const togglePlay = useStore((s) => s.togglePlay)
  const videoRef = usePlayer(ordered)
  const hasClips = ordered.length > 0

  return (
    <div className={styles.stage}>
      <div className={styles.frameWrap}>
        <div className={styles.frame}>
          {hasClips ? (
            <>
              <video ref={videoRef} className={styles.video} playsInline />
              {!playing && (
                <button type="button" className={styles.overlay} onClick={togglePlay} aria-label="Воспроизвести">
                  <span className={styles.playBtn}>
                    <Play size={26} />
                  </span>
                </button>
              )}
            </>
          ) : (
            <EmptyState
              icon={<MonitorPlay size={40} />}
              title="Предпросмотр"
              hint="Добавьте клипы на дорожку — здесь появится ваше будущее видео"
            />
          )}
        </div>
      </div>
      {hasClips && <Transport />}
    </div>
  )
}
