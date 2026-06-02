import { Component, type ReactNode } from 'react'
import styles from './ErrorBoundary.module.css'

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error): void {
    console.error('Ошибка интерфейса:', error)
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className={styles.wrap}>
          <h1 className={styles.title}>Что-то пошло не так</h1>
          <pre className={styles.msg}>{this.state.error.message}</pre>
          <button type="button" className={styles.btn} onClick={() => window.location.reload()}>
            Перезагрузить
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
