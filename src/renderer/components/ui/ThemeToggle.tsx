import { Sun, Moon } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { IconButton } from './IconButton'

export function ThemeToggle() {
  const theme = useStore((s) => s.theme)
  const setTheme = useStore((s) => s.setTheme)
  const isDark = theme === 'dark'
  return (
    <IconButton label={isDark ? 'Светлая тема' : 'Тёмная тема'} onClick={() => setTheme(isDark ? 'light' : 'dark')}>
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </IconButton>
  )
}
