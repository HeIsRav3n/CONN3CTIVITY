// Welcome-audio boot — the single early autoplay path.
//
// Runs before React mounts (loaded as a classic script ahead of the module
// bundle). Retries play at 100/500/1500 ms because browsers only allow
// autoplay once the media is ready and the page has had a user gesture
// history; every retry is a no-op once playback has started. The React
// hook (useWelcomeSound) does NOT run its own timer retries — it only
// reacts to mute changes, pageshow and focus — so the two never race on
// the same <audio> element (see L5).
(function () {
  var a = document.getElementById('welcome-audio')
  if (!a) return
  a.volume = 0.9
  try {
    if (localStorage.getItem('conn3ctivity_sound_muted') === '1') {
      a.muted = true
      return
    }
  } catch (e) { /* private mode */ }
  var tryPlay = function () {
    var p = a.play()
    if (p && p.catch) p.catch(function () {})
  }
  tryPlay()
  a.addEventListener('canplaythrough', tryPlay, { once: true })
  setTimeout(tryPlay, 100)
  setTimeout(tryPlay, 500)
  setTimeout(tryPlay, 1500)
})()
