import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/inter'
import './design/tokens.css'
import './design/global.css'
import App from './App'
import { ErrorBoundary } from '@/components/layout/ErrorBoundary'
import { useStore } from '@/store/useStore'

// Тестовый сид для E2E: Playwright драйвит состояние через это окно.
;(window as unknown as { __insplicer?: { store: typeof useStore } }).__insplicer = { store: useStore }

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)
