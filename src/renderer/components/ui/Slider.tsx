import * as RSlider from '@radix-ui/react-slider'
import { cn } from './cn'
import styles from './Slider.module.css'

export interface SliderProps {
  value: number
  min: number
  max: number
  step?: number
  ariaLabel: string
  className?: string
  onValueChange: (value: number) => void
}

export function Slider({ value, min, max, step = 1, ariaLabel, className, onValueChange }: SliderProps) {
  return (
    <RSlider.Root
      className={cn(styles.root, className)}
      value={[value]}
      min={min}
      max={max}
      step={step}
      onValueChange={([v]) => onValueChange(v ?? min)}
    >
      <RSlider.Track className={styles.track}>
        <RSlider.Range className={styles.range} />
      </RSlider.Track>
      <RSlider.Thumb className={styles.thumb} aria-label={ariaLabel} />
    </RSlider.Root>
  )
}
