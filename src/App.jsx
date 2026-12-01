import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import Lenis from 'lenis'
import { motion, useScroll, useSpring } from 'framer-motion'
import { useDeviceCapability } from './hooks/useDeviceCapability'
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'
import { HeroSection } from './sections/HeroSection'
import { Analytics } from '@vercel/analytics/react'
import { supabase, userFromSession } from './lib/supabase'
import { TEAM } from './data/siteData'
import { HoneypotTarpit } from './components/HoneypotTarpit'
import { useSoundEffects } from './hooks/useSoundEffects'
import { useWelcomeSound } from './hooks/useWelcomeSound'

// Code splitting (bundle fix): every section below the hero — plus the
// game, the profile modal and the ambient layers — is its own chunk that
// loads on demand. The first paint only carries Hero, Navbar and Footer.
const AboutSection = lazy(() => import('./sections/AboutSection').then((m) => ({ default: m.AboutSection })))
const MVCSection = lazy(() => import('./sections/MVCSection').then((m) => ({ default: m.MVCSection })))
const PartnershipsSection = lazy(() => import('./sections/PartnershipsSection').then((m) => ({ default: m.PartnershipsSection })))
const TeamSection = lazy(() => import('./sections/TeamSection').then((m) => ({ default: m.TeamSection })))
const GoalsSection = lazy(() => import('./sections/GoalsSection').then((m) => ({ default: m.GoalsSection })))
const MapSection = lazy(() => import('./sections/MapSection').then((m) => ({ default: m.MapSection })))
const DetectivitySection = lazy(() => import('./sections/DetectivitySection').then((m) => ({ default: m.DetectivitySection })))
const GlobalMascots = lazy(() => import('./components/GlobalMascots').then((m) => ({ default: m.GlobalMascots })))
const MascotTicTacToe = lazy(() => import('./components/MascotTicTacToe').then((m) => ({ default: m.MascotTicTacToe })))
const CursorGlow = lazy(() => import('./components/CursorGlow').then((m) => ({ default: m.CursorGlow })))
const ProfileModal = lazy(() => import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal })))

// Fallback shown while a lazy section chunk loads. It carries the section
// id so anchor navigation works before the chunk arrives.
function SectionFallback({ id, label }) {
  return (
    <section id={id} aria-label={`Loading ${label}`} className="relative py-24 md:py-32 px-4">
      <div className="max-w-6xl mx-auto flex flex-col items-center gap-3">
        <span className="font-['Josefin_Sans'] text-[0.6rem] tracking-[0.35em] uppercase" style={{ color: '#C9A96E' }}>
          Loading // {label}
        </span>
        <span className="block h-px w-24" style={{ background: 'rgba(201,169,110,0.3)' }} />
      </div>
    </section>
  )
}

// One persistent atmosphere for the whole page (research: a single ribbon
// / particle field running the full page height, changing with scroll,
// instead of a new background per section). Pure CSS, scroll-reactive via
// rAF, and off entirely for reduced motion or mobile.
function PageRibbon({ enabled }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!enabled) return undefined
    let raf = 0
    const update = () => {
      raf = 0
      const y = window.scrollY || 0
      const el = ref.current
      if (el) {
        // Slow drift with scroll: the field deepens as you travel down.
        const t = Math.min(y / 4000, 1)
        el.style.opacity = String(0.55 + t * 0.45)
        el.style.transform = `translateY(${(-y * 0.04).toFixed(1)}px)`
      }
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [enabled])
  if (!enabled) return null
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="cinematic-aurora cinematic-aurora-a" style={{ top: '12%' }} />
      <div className="cinematic-aurora cinematic-aurora-b" style={{ top: '58%' }} />
    </div>
  )
}

// Page scroll progress bar — app level, not tied to the hero, so it stays
// mounted and accurate across every section.
function ScrollProgressBar({ progress }) {
  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2px] z-[100] origin-left"
      style={{
        scaleX: progress,
        background: 'linear-gradient(90deg, #C9A96E, #EDE8DC)',
      }}
    />
  )
}


export default function App() {
  // Remove the HTML loading skeleton once React has mounted
  useEffect(() => {
    // M1: tells public/error-handler.js the app mounted, so later errors
    // are console-only and never wipe the page.
    window.__conn3ctivityMounted = true
    const el = document.getElementById('app-loading')
    if (el) el.style.opacity = '0'
    const t = setTimeout(() => { if (el) el.remove() }, 400)
    return () => clearTimeout(t)
  }, [])

  const [gameOpen, setGameOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [discordUser, setDiscordUser] = useState(null)
  const device = useDeviceCapability()
  const reducedMotion = usePrefersReducedMotion()
  const lenisRef = useRef(null)
  const { playHover, playClick } = useSoundEffects()
  useWelcomeSound({ enabled: !reducedMotion })

  const { scrollYProgress } = useScroll()
  const smoothProgress = useSpring(scrollYProgress, { damping: 30, stiffness: 100 })

  // Global Sound Event Listeners
  useEffect(() => {
    if (reducedMotion) return undefined

    const handleMouseOver = (e) => {
      if (e.target.closest('a, button, [role="button"]')) {
        playHover()
      }
    }
    const handleClick = (e) => {
      if (e.target.closest('a, button, [role="button"]')) {
        playClick()
      }
    }

    document.addEventListener('mouseover', handleMouseOver)
    document.addEventListener('click', handleClick)

    return () => {
      document.removeEventListener('mouseover', handleMouseOver)
      document.removeEventListener('click', handleClick)
    }
  }, [playHover, playClick, reducedMotion])

  // Auth — Supabase Discord OAuth only
  useEffect(() => {
    if (!supabase) return undefined

    const applySession = (session) => {
      setDiscordUser(userFromSession(session))
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error('[auth] getSession', error.message)
      applySession(data?.session)
      const params = new URLSearchParams(window.location.search)
      if (params.has('code') || params.has('error')) {
        window.history.replaceState({}, document.title, window.location.pathname + window.location.hash)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setDiscordUser(null);
  };

  useEffect(() => {
    if (reducedMotion || device.isMobile) return undefined

    const lenis = new Lenis({
      duration: 1.4,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      touchMultiplier: 1.5,
    })

    lenisRef.current = lenis

    let rafId = 0
    function raf(time) {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [device.isMobile, reducedMotion])

  // --- CRAZY ASS SECURITY SYSTEM (HONEYPOT & SHUTDOWN) ---
  // L8: a logged-in owner session is exempt from the tarpit. The owner is
  // the founder listed in the team data (handle thejasich); the exemption
  // only applies while that Discord account is signed in, and changes
  // nothing for anyone else — including other signed-in members.
  const ownerHandles = TEAM.filter((t) => /founder/i.test(t.role || ''))
    .map((t) => (t.handle || '').toLowerCase())
  const isOwnerSession = !!discordUser
    && ownerHandles.includes((discordUser.handle || discordUser.username || '').toLowerCase())
  useEffect(() => {
    if (!isOwnerSession) return undefined
    // Clear any stale lockout the owner picked up before signing in.
    try { localStorage.removeItem('tarpit_timeout') } catch { /* private mode */ }
    return undefined
  }, [isOwnerSession])

  const path = window.location.pathname.toLowerCase()
  const isHackAttempt = ['/wp-admin', '/phpmyadmin', '/.env', '/config.json', '/shell.php', '/backup.zip', '/database.sql'].some(p => path.includes(p))
  let tarpitUntil = 0
  try {
    tarpitUntil = parseInt(localStorage.getItem('tarpit_timeout') || '0', 10) || 0
  } catch { /* private mode */ }
  const isRebooting = tarpitUntil > Date.now()

  if (isRebooting && !isOwnerSession) {
    return <HoneypotTarpit state="rebooting" />
  }

  if (isHackAttempt && !isOwnerSession) {
    return <HoneypotTarpit state="breach" />
  }

  const showAmbientFx = !reducedMotion && !device.isMobile

  return (
    <div className="relative min-h-screen overflow-x-clip w-full" style={{ background: 'var(--void)' }}>
      <ScrollProgressBar progress={smoothProgress} />
      <PageRibbon enabled={showAmbientFx} />
      {showAmbientFx && (
        <Suspense fallback={null}>
          <CursorGlow />
        </Suspense>
      )}
      <Navbar
        user={discordUser}
        onLogout={handleLogout}
        onProfileClick={() => setProfileOpen(true)}
      />

      {showAmbientFx && (
        <Suspense fallback={null}>
          <GlobalMascots />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <MascotTicTacToe isOpen={gameOpen} onClose={() => setGameOpen(false)} user={discordUser} />
      </Suspense>
      <Suspense fallback={null}>
        <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} user={discordUser} />
      </Suspense>

      <main className="relative z-10">
        <HeroSection onThreeClick={() => setGameOpen(true)} />
        <div>
          <Suspense fallback={<SectionFallback id="about" label="About" />}>
            <AboutSection />
          </Suspense>
          <div className="section-divider mx-8" />
          <Suspense fallback={<SectionFallback id="mvc-spotlight" label="MVC Spotlight" />}>
            <MVCSection />
          </Suspense>
          <div className="section-divider mx-8" />
          <Suspense fallback={<SectionFallback id="partnerships" label="Partnerships" />}>
            <PartnershipsSection />
          </Suspense>
          <div className="section-divider mx-8" />
          <Suspense fallback={<SectionFallback id="team" label="Team" />}>
            <TeamSection />
          </Suspense>
          <div className="section-divider mx-8" />
          <Suspense fallback={<SectionFallback id="map" label="Conn3ction Map" />}>
            <MapSection />
          </Suspense>
          <div className="section-divider mx-8" />
          <Suspense fallback={<SectionFallback id="detectivity" label="Detectivity" />}>
            <DetectivitySection />
          </Suspense>
          <div className="section-divider mx-8" />
          <Suspense fallback={<SectionFallback id="connect" label="Connect" />}>
            <GoalsSection />
          </Suspense>
        </div>
      </main>

      <Footer />
      <Analytics />
    </div>
  )
}
