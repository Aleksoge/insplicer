import { useEffect } from 'react'
import { X, AlertCircle, Info } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { cn } from '@/components/ui'
import styles from './Toaster.module.css'

export function Toaster() {
  const toasts = useStore((s) => s.toasts)
  const removeToast = useStore((s) => s.removeToast)
  return (
    <div className={styles.wrap}>
      {toasts.map((t) => (
        <ToastItem key={t.id} message={t.message} kind={t.kind} onClose={() => removeToast(t.id)} />
      ))}
    </div>
  )
}

function ToastItem({ message, kind, onClose }: { message: string; kind: 'error' | 'info'; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 4500)
    return () => clearTimeout(t)
  }, [onClose])
  return (
    <div className={cn(styles.toast, styles[kind])} role="status">
      {kind === 'error' ? <AlertCircle size={16} /> : <Info size={16} />}
      <span className={styles.msg}>{message}</span>
      <button type="button" className={styles.close} onClick={onClose} aria-label="Закрыть">
        <X size={14} />
      </button>
    </div>
  )
}
