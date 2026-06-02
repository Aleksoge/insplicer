import { useState } from 'react'
import { Copy, Check, Globe, Mail } from 'lucide-react'
import { Dialog, cn } from '@/components/ui'
import styles from './SupportDialog.module.css'

interface DonateLink {
  title: string
  url: string
  href: string
}

interface Crypto {
  network: string
  address: string
}

const DONATE: DonateLink[] = [
  { title: 'Boosty', url: 'boosty.to/aleksoge/donate', href: 'https://boosty.to/aleksoge/donate' },
  { title: 'DonationAlerts', url: 'donationalerts.com/r/aleksoge', href: 'https://www.donationalerts.com/r/aleksoge' },
  { title: 'DonatePay', url: 'new.donatepay.ru/@aleksoge', href: 'https://new.donatepay.ru/@aleksoge' },
]

const PRIMARY_CRYPTO: Crypto = { network: 'USDT · TRC-20', address: 'TVgsuqd8AiE62rRC7QamcSNauJ3pzVwvqs' }

const OTHER_CRYPTO: Crypto[] = [
  { network: 'USDT · ETH (ERC-20)', address: '0xf921321Bd286598a14d1240a59F0F5a64c93864D' },
  { network: 'USDT · SOL (SPL)', address: '3HrZoFgYV4dKk3da98KDpzwqfcnA3xXgDvAT42AFGaNF' },
  { network: 'USDT · BNB Smart Chain (BEP-20)', address: '0xf921321Bd286598a14d1240a59F0F5a64c93864D' },
  { network: 'BNB · BSC (BEP-20)', address: '0xf921321Bd286598a14d1240a59F0F5a64c93864D' },
  { network: 'TRX · Tron', address: 'TVgsuqd8AiE62rRC7QamcSNauJ3pzVwvqs' },
  { network: 'BTC · Bitcoin', address: 'bc1qj0tx5em6ardpuym5vtdelqztj4eqlja78wp87q' },
  { network: 'ETH · Ethereum', address: '0xf921321Bd286598a14d1240a59F0F5a64c93864D' },
  { network: 'XRP · Ripple', address: 'rNNW4GjEii4eHXgZSZ2Eg3Q4tFyDZ6f9KW' },
  { network: 'SOL · Solana', address: '3HrZoFgYV4dKk3da98KDpzwqfcnA3xXgDvAT42AFGaNF' },
  { network: 'LTC · Litecoin', address: 'LRCKUZ1WUhveRgcwT11kct6dtaGs1eER2x' },
]

/** Запасной путь копирования, когда navigator.clipboard недоступен. */
function fallbackCopy(text: string): void {
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.position = 'absolute'
  ta.style.left = '-9999px'
  document.body.appendChild(ta)
  ta.select()
  try {
    document.execCommand('copy')
  } catch {
    /* игнорируем — лучше тихий no-op, чем падение */
  }
  ta.remove()
}

function CryptoRow({ network, address }: Crypto) {
  const [copied, setCopied] = useState(false)

  const copy = () => {
    const done = () => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(address).then(done, () => {
        fallbackCopy(address)
        done()
      })
    } else {
      fallbackCopy(address)
      done()
    }
  }

  return (
    <div className={styles.crypto}>
      <span className={styles.cryptoNet}>{network}</span>
      <code className={styles.addr} title="Скопировать" onClick={copy}>
        {address}
      </code>
      <button
        type="button"
        className={cn(styles.copy, copied && styles.copied)}
        aria-label={`Скопировать адрес ${network}`}
        onClick={copy}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? 'Скопировано' : 'Копировать'}
      </button>
    </div>
  )
}

export function SupportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose()
      }}
      title="Поддержать"
    >
      <p className={styles.lead}>
        Если проект тебе пригодился — буду благодарен за поддержку. Любая сумма помогает развивать мои open-source
        проекты и держать их бесплатными.
      </p>

      <ul className={styles.list}>
        {DONATE.map((d) => (
          <li key={d.title}>
            <a className={styles.link} href={d.href} target="_blank" rel="noopener noreferrer">
              <span className={styles.linkTitle}>{d.title}</span>
              <span className={styles.linkUrl}>{d.url}</span>
            </a>
          </li>
        ))}
        <li>
          <CryptoRow {...PRIMARY_CRYPTO} />
        </li>
      </ul>

      <details className={styles.more}>
        <summary className={styles.summary}>Показать другие криптовалюты</summary>
        <ul className={styles.list}>
          {OTHER_CRYPTO.map((c) => (
            <li key={c.network}>
              <CryptoRow {...c} />
            </li>
          ))}
        </ul>
      </details>

      <h3 className={styles.subhead}>Разработчик</h3>
      <ul className={styles.list}>
        <li>
          <a className={styles.link} href="https://inaleks.com/" target="_blank" rel="noopener noreferrer">
            <span className={styles.linkTitle}>
              <Globe size={14} /> Сайт
            </span>
            <span className={styles.linkUrl}>inaleks.com</span>
          </a>
        </li>
        <li>
          <a className={styles.link} href="mailto:inaleks@inbox.ru">
            <span className={styles.linkTitle}>
              <Mail size={14} /> Почта
            </span>
            <span className={styles.linkUrl}>inaleks@inbox.ru</span>
          </a>
        </li>
      </ul>
    </Dialog>
  )
}
