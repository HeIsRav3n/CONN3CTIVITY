import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(e) { return { error: e } }
  componentDidCatch(error, info) {
    // Log for debugging; never render the message or stack to visitors.
    console.error('[ErrorBoundary]', error, info?.componentStack || '')
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 40, background: '#0b0a08', minHeight: '100vh', color: '#EDE8DC', fontFamily: 'monospace', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 16 }}>
          <h1 style={{ color: '#C9A96E', fontSize: 20, letterSpacing: '0.2em', textTransform: 'uppercase' }}>Something went wrong</h1>
          <p style={{ color: 'rgba(237,232,220,0.6)', fontSize: 14, lineHeight: 1.6 }}>This part of CONN3CTIVITY could not load. Please reload the page.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ background: '#C9A96E', color: '#0B0A08', border: 'none', padding: '12px 24px', fontSize: 12, letterSpacing: '0.25em', textTransform: 'uppercase', cursor: 'pointer' }}
          >
            Reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
