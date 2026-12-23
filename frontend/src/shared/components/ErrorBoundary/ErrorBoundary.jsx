import { Component } from 'react'
import StatusScreen from '../StatusScreen/StatusScreen'

/**
 * Ловить краші рендеру всього дерева і показує запасний екран
 * замість білої сторінки.
 */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Unhandled render error:', error, info)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <StatusScreen
        title="Тут щось вибухнуло"
        text="Сторінка не відкрилась. Усе, що ти зберіг у своїх світах, на місці. Онови сторінку, найчастіше це допомагає."
      >
        <button type="button" onClick={() => window.location.reload()}>
          Оновити сторінку
        </button>
        <button type="button" onClick={() => window.location.assign('/app')}>
          До моїх світів
        </button>
      </StatusScreen>
    )
  }
}
