/**
 * Тайм-код для UI. Без часов: `1:03`. С часами: `1:01:01`.
 * С кадрами (frames = fps): добавляет `.NN`, напр. `0:03.15`.
 */
export function formatTimecode(totalSec: number, opts?: { frames?: number }): string {
  const sec = Number.isFinite(totalSec) ? Math.max(0, totalSec) : 0
  const whole = Math.floor(sec)
  const h = Math.floor(whole / 3600)
  const m = Math.floor((whole % 3600) / 60)
  const s = whole % 60

  const base =
    h > 0
      ? `${h}:${pad(m)}:${pad(s)}`
      : `${m}:${pad(s)}`

  if (opts?.frames && opts.frames > 0) {
    const frame = Math.floor((sec - whole) * opts.frames)
    return `${base}.${pad(frame)}`
  }
  return base
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}
