import { Component } from 'react'

/**
 * Catches render-time crashes anywhere beneath it and shows a visible error
 * card instead of letting React unmount the whole tree (a blank white page).
 *
 * It is keyed by pathname in App, so navigating away from a crashed page
 * automatically resets it; the buttons offer an in-place retry or a reload.
 */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Render error caught:', error, info?.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="mx-auto max-w-2xl px-4 py-24">
        <div className="card p-8 text-center">
          <p className="text-4xl" aria-hidden="true">
            ⚠️
          </p>
          <h1 className="mt-4 text-2xl font-bold text-heading">Something went wrong</h1>
          <p className="mt-2 text-sm text-gray-500">
            The page hit an unexpected error and could not finish rendering. You can try again
            or reload the page.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-50 p-3 text-left text-xs text-slate-600">
            {String(error?.message || error)}
          </pre>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" className="btn-outline" onClick={() => this.setState({ error: null })}>
              Try again
            </button>
            <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
              Reload page
            </button>
          </div>
        </div>
      </div>
    )
  }
}
