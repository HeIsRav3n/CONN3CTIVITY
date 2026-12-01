// Global error reporting (M1).
//
// Behaviour, by design:
// - Errors are always logged to the console (and never rendered to visitors).
// - While the app is still mounting (before React sets
//   window.__conn3ctivityMounted), an uncaught error means the visitor
//   would otherwise see a blank page, so a short generic panel is shown
//   with a reload button. It contains no message, file, line or stack.
// - Once the app has mounted, errors never wipe the page: the React
//   ErrorBoundary handles render errors and everything else is console
//   only. A toast-level failure in a game or a map handler must not
//   destroy the whole site.
// - Known noise (non-finite canvas math, wallet-extension conflicts) is
//   ignored outright.
(function () {
  function isNoise(msg) {
    return !!msg && (
      msg.indexOf('non-finite') !== -1
      || msg.indexOf('ethereum') !== -1
      || msg.indexOf('CanvasRenderingContext2D') !== -1
    )
  }

  function isBenignRejection(msg) {
    return !!msg && /supabase|AuthApiError|Failed to fetch|NetworkError|abort/i.test(msg)
  }

  function showMountPanel() {
    var loading = document.getElementById('app-loading')
    if (loading) loading.remove()
    var root = document.getElementById('root')
    if (!root) return
    root.textContent = ''
    var wrap = document.createElement('div')
    wrap.setAttribute('style', 'padding:40px;background:#0b0a08;min-height:100vh;color:#EDE8DC;font-family:monospace;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:16px')
    var h = document.createElement('h1')
    h.setAttribute('style', 'color:#C9A96E;font-size:20px;letter-spacing:0.2em;text-transform:uppercase')
    h.textContent = 'Something went wrong'
    var p = document.createElement('p')
    p.setAttribute('style', 'color:rgba(237,232,220,0.6);font-size:14px;line-height:1.6')
    p.textContent = 'CONN3CTIVITY could not load. Please reload the page.'
    var btn = document.createElement('button')
    btn.setAttribute('style', 'background:#C9A96E;color:#0B0A08;border:none;padding:12px 24px;font-size:12px;letter-spacing:0.25em;text-transform:uppercase;cursor:pointer')
    btn.textContent = 'Reload'
    btn.addEventListener('click', function () { window.location.reload() })
    wrap.appendChild(h)
    wrap.appendChild(p)
    wrap.appendChild(btn)
    root.appendChild(wrap)
  }

  window.onerror = function (msg, src, line, col, err) {
    if (isNoise(msg)) return true
    console.error('[fatal]', msg, err || '')
    if (!window.__conn3ctivityMounted) showMountPanel()
    return true
  }

  window.addEventListener('unhandledrejection', function (e) {
    var msg = e.reason && (e.reason.message || String(e.reason))
    if (isNoise(msg) || isBenignRejection(msg)) return
    console.error('[unhandledrejection]', e.reason || '')
    if (!window.__conn3ctivityMounted) showMountPanel()
  })
})()
