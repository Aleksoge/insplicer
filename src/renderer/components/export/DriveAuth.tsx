import { useState } from 'react'
import { LogIn, LogOut, KeyRound, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui'
import type { DriveStatus } from '@shared/types'
import styles from './DriveAuth.module.css'

const CONSOLE_URL = 'https://console.cloud.google.com/apis/credentials'

export function DriveAuth({ status, onRefresh }: { status: DriveStatus | null; onRefresh: () => void }) {
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [editingKeys, setEditingKeys] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!status) return <div className={styles.muted}>Проверяем доступ…</div>

  const saveKeys = async (): Promise<void> => {
    if (!clientId.trim() || !clientSecret.trim()) return
    setBusy(true)
    await window.api.gdriveSetCredentials(clientId.trim(), clientSecret.trim())
    setBusy(false)
    setEditingKeys(false)
    setClientId('')
    setClientSecret('')
    onRefresh()
  }

  const signIn = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    const r = await window.api.gdriveSignIn()
    setBusy(false)
    if (!r.ok) setError(r.error ?? 'Не удалось войти')
    onRefresh()
  }

  const signOut = async (): Promise<void> => {
    await window.api.gdriveSignOut()
    onRefresh()
  }

  if (!status.configured || editingKeys) {
    return (
      <div className={styles.keys}>
        <div className={styles.guide}>
          <KeyRound size={16} className={styles.guideIcon} />
          <div className={styles.guideText}>
            Нужен OAuth-клиент Google (тип «Desktop app») с включённым Drive API.{' '}
            <a href={CONSOLE_URL} target="_blank" rel="noreferrer" className={styles.link}>
              Открыть Google Cloud <ExternalLink size={11} />
            </a>
            <ol className={styles.steps}>
              <li>Создайте проект → APIs &amp; Services → включите «Google Drive API».</li>
              <li>OAuth consent screen: тип External, добавьте себя в Test users.</li>
              <li>Credentials → Create credentials → OAuth client ID → «Desktop app».</li>
              <li>Скопируйте Client ID и Client Secret сюда.</li>
            </ol>
          </div>
        </div>
        <input
          className={styles.input}
          placeholder="Client ID"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
        />
        <input
          className={styles.input}
          placeholder="Client Secret"
          type="password"
          value={clientSecret}
          onChange={(e) => setClientSecret(e.target.value)}
        />
        <div className={styles.row}>
          {status.configured && (
            <Button size="sm" variant="ghost" onClick={() => setEditingKeys(false)}>
              Отмена
            </Button>
          )}
          <Button
            size="sm"
            variant="primary"
            loading={busy}
            disabled={!clientId.trim() || !clientSecret.trim()}
            onClick={saveKeys}
          >
            Сохранить ключи
          </Button>
        </div>
      </div>
    )
  }

  if (!status.signedIn) {
    return (
      <div className={styles.signin}>
        <Button variant="primary" iconLeft={<LogIn size={16} />} loading={busy} onClick={signIn}>
          Войти в Google
        </Button>
        <button type="button" className={styles.changeKeys} onClick={() => setEditingKeys(true)}>
          сменить ключи
        </button>
        {error && <div className={styles.error}>{error}</div>}
      </div>
    )
  }

  return (
    <div className={styles.account}>
      <div className={styles.acc}>
        <span className={styles.dot} />
        <span className={styles.email}>{status.email ?? 'Google-аккаунт подключён'}</span>
      </div>
      <button type="button" className={styles.signout} onClick={signOut}>
        <LogOut size={14} /> Выйти
      </button>
    </div>
  )
}
