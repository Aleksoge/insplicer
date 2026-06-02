import { nanoid } from 'nanoid'

/** Короткий уникальный id с человекочитаемым префиксом, напр. `clip_a1b2c3d4`. */
export function newId(prefix: string): string {
  return `${prefix}_${nanoid(8)}`
}
