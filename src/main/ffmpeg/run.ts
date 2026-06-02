import { spawn } from 'node:child_process'

export interface RunOptions {
  onProgress?: (sec: number) => void
  onStderr?: (text: string) => void
  signal?: AbortSignal
}

export interface RunResult {
  code: number
  stderr: string
}

export function runFfmpeg(bin: string, args: string[], opts: RunOptions = {}): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { windowsHide: true })
    let stderr = ''

    const onAbort = (): void => {
      child.kill('SIGKILL')
    }
    if (opts.signal) {
      if (opts.signal.aborted) child.kill('SIGKILL')
      else opts.signal.addEventListener('abort', onAbort, { once: true })
    }

    child.stdout?.on('data', (d: Buffer) => {
      const sec = parseProgress(d.toString())
      if (sec != null && opts.onProgress) opts.onProgress(sec)
    })
    child.stderr?.on('data', (d: Buffer) => {
      const s = d.toString()
      stderr += s
      opts.onStderr?.(s)
    })
    child.on('error', (err) => {
      opts.signal?.removeEventListener('abort', onAbort)
      reject(err)
    })
    child.on('close', (code) => {
      opts.signal?.removeEventListener('abort', onAbort)
      resolve({ code: code ?? -1, stderr })
    })
  })
}

/** Текущее время из `-progress pipe:1` (строки `out_time=HH:MM:SS.micros`). */
export function parseProgress(chunk: string): number | null {
  let last: number | null = null
  for (const line of chunk.split(/\r?\n/)) {
    const m = /^out_time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(line.trim())
    if (m) last = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
  }
  return last
}
