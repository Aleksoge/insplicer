import Store from 'electron-store'

// Ленивая инициализация: electron-store обращается к userData, доступному после app ready.
let instance: Store<Record<string, unknown>> | null = null

function store(): Store<Record<string, unknown>> {
  if (!instance) {
    instance = new Store<Record<string, unknown>>({ defaults: { theme: 'dark' } })
  }
  return instance
}

export function storeGet<T = unknown>(key: string): T | undefined {
  return store().get(key) as T | undefined
}

export function storeSet(key: string, value: unknown): void {
  store().set(key, value)
}

export interface WindowBounds {
  width: number
  height: number
  x?: number
  y?: number
}

export function getWindowBounds(): WindowBounds | undefined {
  return store().get('windowBounds') as WindowBounds | undefined
}

export function setWindowBounds(b: WindowBounds): void {
  store().set('windowBounds', b)
}
