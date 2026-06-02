import { safeStorage } from 'electron'

// Шифрование секретов (Client Secret, refresh token) через DPAPI/Keychain, где доступно.
export function encryptSecret(value: string): string {
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return 'v1:' + safeStorage.encryptString(value).toString('base64')
    }
  } catch {
    /* нет безопасного хранилища — падать назад на base64 */
  }
  return 'raw:' + Buffer.from(value, 'utf8').toString('base64')
}

export function decryptSecret(stored: string | undefined): string {
  if (!stored) return ''
  if (stored.startsWith('v1:')) {
    try {
      return safeStorage.decryptString(Buffer.from(stored.slice(3), 'base64'))
    } catch {
      return ''
    }
  }
  if (stored.startsWith('raw:')) {
    return Buffer.from(stored.slice(4), 'base64').toString('utf8')
  }
  return ''
}
