/** URL для проигрывания локального файла через приватный протокол clip://. */
export function clipUrl(filePath: string): string {
  return `clip://media/?p=${encodeURIComponent(filePath)}`
}
