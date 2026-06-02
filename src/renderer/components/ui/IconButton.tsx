import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from './cn'
import { Tooltip } from './Tooltip'
import styles from './IconButton.module.css'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  active?: boolean
  size?: 'sm' | 'md'
  tone?: 'default' | 'danger'
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, active = false, size = 'md', tone = 'default', className, children, ...rest },
  ref,
) {
  return (
    <Tooltip content={label}>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        aria-pressed={active}
        className={cn(styles.iconBtn, styles[size], active && styles.active, tone === 'danger' && styles.danger, className)}
        {...rest}
      >
        {children}
      </button>
    </Tooltip>
  )
})
