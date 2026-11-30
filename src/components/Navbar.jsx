import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SITE_DATA } from '../data/siteData'
import { userAvatarSrc, signInWithDiscord } from '../lib/supabase'
import { isSoundMuted, toggleSoundMuted, subscribeSoundMuted } from '../lib/soundPrefs'
import { luxuryEase } from '../lib/motion'

function NavLogo() {
  const word = {
    fontFamily: "'Josefin Sans', sans-serif",
    fontWeight: 200,
    fontSize: '0.82rem',
    letterSpacing: '0.14em',
    color: 'rgba(237,232,220,0.9)',
    lineHeight: 1,
    whiteSpace: 'nowrap',
  }

  return (
    <span className="flex items-center" aria-label="CONN3CTIVITY">
      <span style={word}>CONN</span>
      <img
        src="/logo-3d.png"
        alt=""
        className="block h-9 w-9 shrink-0 object-contain -mx-0.5"
        style={{ filter: 'drop-shadow(0 0 10px rgba(201,169,110,0.35))' }}
      />
      <span style={word}>CTIVITY</span>
    </span>
  )
}

export function Navbar({ user, onLogout, onProfileClick }) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('home')
  const [soundMuted, setSoundMutedState] = useState(() => isSoundMuted())
  const [loginError, setLoginError] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [openGroup, setOpenGroup] = useState(null)

  const handleDiscordLogin = async () => {
    setLoginError('')
    setLoginBusy(true)
    const { error } = await signInWithDiscord()
    if (error) {
      setLoginError(error.message || 'Discord login failed')
      setLoginBusy(false)
    }
  }

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => subscribeSoundMuted(setSoundMutedState), [])

  // Track active section with a single IntersectionObserver for all sections.
  // Sections below the hero are lazy chunks, so they may not exist yet when
  // this runs: a MutationObserver re-scans and observes each id as its
  // chunk mounts.
  useEffect(() => {
    const sections = ['home', 'about', 'mvc-spotlight', 'partnerships', 'team', 'map', 'detectivity', 'connect']
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (visible) setActiveSection(visible.target.id)
      },
      { threshold: 0.3 },
    )
    const observed = new Set()
    const scan = () => {
      sections.forEach((id) => {
        if (observed.has(id)) return
        const el = document.getElementById(id)
        if (el) {
          observer.observe(el)
          observed.add(id)
        }
      })
    }
    scan()
    const mo = new MutationObserver(scan)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      mo.disconnect()
    }
  }, [])

  // Close any open dropdown on Escape
  useEffect(() => {
    if (!openGroup) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpenGroup(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openGroup])

  // Lock body scroll and close on Escape while the mobile menu is open
  useEffect(() => {
    if (!menuOpen) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const navLinks = [
    { label: 'Home', href: '#home', id: 'home' },
    { label: 'About', href: '#about', id: 'about' },
    { label: 'MVC', href: '#mvc-spotlight', id: 'mvc-spotlight' },
    { label: 'Map', href: '#map', id: 'map' },
    { label: 'Detectivity', href: '#detectivity', id: 'detectivity' },
    { label: 'Connect', href: '#connect', id: 'connect' },
  ]

  // Desktop mega menu: three grouped panels, each item with a one-line
  // description where it needs explaining. Home and Connect stay direct.
  const navGroups = [
    {
      label: 'Network', id: 'about',
      items: [
        { label: 'About', href: '#about', id: 'about', desc: 'What we are' },
        { label: 'Conn3ction Map', href: '#map', id: 'map', desc: 'Every Conn3ctor, live' },
        { label: 'Team', href: '#team', id: 'team', desc: 'The people behind it' },
      ],
    },
    {
      label: 'Community', id: 'mvc-spotlight',
      items: [
        { label: 'MVC Spotlight', href: '#mvc-spotlight', id: 'mvc-spotlight', desc: 'Most Valuable Conn3ctor' },
        { label: 'Partnerships', href: '#partnerships', id: 'partnerships', desc: 'Communities we work with' },
        { label: 'Goals', href: '#connect', id: 'connect', desc: 'Where this is going' },
      ],
    },
    {
      label: 'Safety', id: 'detectivity',
      items: [
        { label: 'Detectivity', href: '#detectivity', id: 'detectivity', desc: 'Scam reports, verified' },
        { label: 'Connect', href: '#connect', id: 'connect', desc: 'Request Discord access' },
      ],
    },
  ]

  const getSectionLink = (sectionId) => {
    const map = { partnerships: 'about', team: 'about' }
    return map[sectionId] || sectionId
  }

  return (
    <motion.nav
      id="navbar"
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: luxuryEase }}
      className="fixed top-0 left-0 right-0 z-50"
      style={{
        // The nav is fixed over the hero, and the hero title scrolls up
        // underneath it while fading. A transparent nav lets the title
        // letters show through behind the links (live preview, 2026-11-20),
        // so the nav always carries a dark top scrim — solid at the top,
        // fading to transparent at its bottom edge — even before scrolling.
        // Once scrolled it switches to the blurred solid background below.
        background: scrolled
          ? 'rgba(11,10,8,0.88)'
          : 'linear-gradient(180deg, rgba(11,10,8,0.92) 0%, rgba(11,10,8,0.72) 55%, rgba(11,10,8,0) 100%)',
        backdropFilter: scrolled ? 'blur(28px) saturate(1.4)' : 'none',
        WebkitBackdropFilter: scrolled ? 'blur(28px) saturate(1.4)' : 'none',
        borderBottom: scrolled
          ? '1px solid rgba(201,169,110,0.12)'
          : 'none',
        boxShadow: scrolled
          ? '0 1px 0 0 rgba(201,169,110,0.06), 0 8px 32px rgba(0,0,0,0.3)'
          : 'none',
        transition: 'all 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
          {/* Gold top accent line — appears on scroll */}
          <motion.div
            animate={{ scaleX: scrolled ? 1 : 0, opacity: scrolled ? 1 : 0 }}
            transition={{ duration: 0.5 }}
            className="absolute top-0 left-0 right-0 h-[1px] origin-left"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(201,169,110,0.5) 40%, rgba(237,232,220,0.6) 50%, rgba(201,169,110,0.5) 60%, transparent)' }}
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 h-[4.25rem] sm:h-[4.5rem] flex items-center justify-between gap-3 min-w-0">
            {/* Logo */}
            <motion.a
              href="#home"
              whileHover={{ opacity: 0.85 }}
              className="flex items-center min-w-0 shrink-0"
              aria-label="CONN3CTIVITY home"
            >
              <NavLogo />
            </motion.a>

            {/* Desktop nav: Home, three grouped dropdowns, Connect */}
            <div className="hidden lg:flex items-center gap-6 xl:gap-8">
              <NavTopLink label="Home" href="#home" active={getSectionLink(activeSection) === 'home'} />
              {navGroups.map((group) => {
                const isActive = group.items.some((item) => getSectionLink(activeSection) === item.id)
                const open = openGroup === group.label
                return (
                  <div
                    key={group.label}
                    className="relative"
                    onMouseEnter={() => setOpenGroup(group.label)}
                    onMouseLeave={() => setOpenGroup(null)}
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-haspopup="true"
                      onClick={() => setOpenGroup(open ? null : group.label)}
                      onFocus={() => setOpenGroup(group.label)}
                      style={{
                        fontFamily: "'Josefin Sans', sans-serif",
                        fontWeight: 300,
                        fontSize: '0.68rem',
                        letterSpacing: '0.18em',
                        textTransform: 'uppercase',
                        color: isActive ? 'rgba(201,169,110,0.95)' : 'rgba(237,232,220,0.5)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '6px 0 2px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      {group.label}
                      <span aria-hidden="true" style={{ fontSize: '0.55rem', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.25s' }}>▾</span>
                      <span
                        style={{
                          position: 'absolute',
                          bottom: -2,
                          left: 0,
                          right: 0,
                          height: '1px',
                          background: 'linear-gradient(90deg, transparent, #C9A96E, transparent)',
                          transform: isActive ? 'scaleX(1)' : 'scaleX(0)',
                          opacity: isActive ? 1 : 0,
                          transition: 'transform 0.3s, opacity 0.3s',
                        }}
                      />
                    </button>
                    <AnimatePresence>
                      {open && (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 8 }}
                          transition={{ duration: 0.22, ease: luxuryEase }}
                          className="absolute left-1/2 -translate-x-1/2 top-full pt-3"
                          style={{ zIndex: 60 }}
                        >
                          <div
                            className="w-64 p-2"
                            style={{
                              background: 'rgba(11,10,8,0.97)',
                              border: '1px solid rgba(201,169,110,0.18)',
                              boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
                              borderRadius: 4,
                              backdropFilter: 'blur(24px)',
                            }}
                          >
                            {group.items.map((item) => (
                              <a
                                key={item.label}
                                href={item.href}
                                onClick={() => setOpenGroup(null)}
                                className="block px-4 py-3 rounded-sm"
                                style={{ textDecoration: 'none' }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(237,232,220,0.05)' }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                              >
                                <span
                                  className="block"
                                  style={{
                                    fontFamily: "'Josefin Sans', sans-serif",
                                    fontWeight: 400,
                                    fontSize: '0.72rem',
                                    letterSpacing: '0.18em',
                                    textTransform: 'uppercase',
                                    color: getSectionLink(activeSection) === item.id ? '#C9A96E' : 'rgba(237,232,220,0.85)',
                                  }}
                                >
                                  {item.label}
                                </span>
                                <span
                                  className="block mt-1"
                                  style={{
                                    fontFamily: "'Josefin Sans', sans-serif",
                                    fontWeight: 300,
                                    fontSize: '0.65rem',
                                    letterSpacing: '0.06em',
                                    color: 'rgba(237,232,220,0.4)',
                                  }}
                                >
                                  {item.desc}
                                </span>
                              </a>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
              <NavTopLink label="Connect" href="#connect" active={getSectionLink(activeSection) === 'connect'} />
            </div>

            {/* CTA buttons */}
            <div className="flex items-center gap-2 md:gap-3">
              <motion.button
                type="button"
                onClick={() => toggleSoundMuted()}
                aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
                title={soundMuted ? 'Unmute' : 'Mute'}
                className="flex items-center justify-center"
                style={{
                  width: 44,
                  height: 44,
                  color: soundMuted ? 'rgba(237,232,220,0.35)' : 'rgba(201,169,110,0.85)',
                  border: '1px solid rgba(237,232,220,0.12)',
                  borderRadius: 2,
                  background: 'transparent',
                }}
                whileHover={{ borderColor: 'rgba(201,169,110,0.4)', color: '#C9A96E' }}
                whileTap={{ scale: 0.95 }}
              >
                <SoundIcon muted={soundMuted} />
              </motion.button>

              {/* X handle */}
              <motion.a
                href={SITE_DATA.twitterUrl}
                target="_blank"
                rel="noopener noreferrer"
                id="twitter-handle-link"
                className="hidden xl:flex items-center gap-2"
                style={{
                  fontFamily: "'Josefin Sans', sans-serif",
                  fontWeight: 300,
                  fontSize: '0.65rem',
                  letterSpacing: '0.2em',
                  textTransform: 'uppercase',
                  color: 'rgba(237,232,220,0.45)',
                  border: '1px solid rgba(237,232,220,0.12)',
                  padding: '0.35rem 0.85rem',
                  borderRadius: '2px',
                }}
                whileHover={{ color: 'rgba(237,232,220,0.85)', borderColor: 'rgba(237,232,220,0.3)' }}
              >
                <XIcon size={10} />
                conn3ctivity_
              </motion.a>

              {/* Discord Auth UI */}
              {user ? (
                <div className="flex items-center gap-2 md:gap-3 ml-1">
                  <button
                    type="button"
                    onClick={onProfileClick}
                    aria-label={`Open ${user.username} profile`}
                    className="flex items-center gap-2 px-1.5 py-1 md:px-2 min-h-[44px] bg-white/5 border border-white/10 rounded-full cursor-pointer hover:bg-white/10 hover:border-[#C9A96E]/50 transition-colors"
                  >
                    <img
                      src={userAvatarSrc(user)}
                      alt={user.username}
                      className="w-6 h-6 rounded-full border border-gold/50 object-cover"
                    />
                    <span className="hidden sm:inline text-[0.65rem] font-space text-cream/80 pr-2">{user.username}</span>
                  </button>
                  <button
                    onClick={onLogout}
                    className="hidden sm:inline text-[0.6rem] font-orbitron text-cream/40 hover:text-red-400 uppercase tracking-widest transition-colors"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <motion.button
                    type="button"
                    onClick={handleDiscordLogin}
                    disabled={loginBusy}
                    className="flex items-center gap-2 bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-70 text-white text-xs px-3 sm:px-4 py-2.5 rounded-sm transition-colors"
                    style={{ fontSize: '0.65rem', letterSpacing: '0.18em', fontFamily: "'Josefin Sans', sans-serif", fontWeight: 600 }}
                    whileHover={{ scale: 1.03, boxShadow: '0 0 20px rgba(88,101,242,0.4)' }}
                    whileTap={{ scale: 0.97 }}
                  >
                    <DiscordIcon />
                    {loginBusy ? 'Opening…' : 'Login'}
                  </motion.button>
                  {loginError ? (
                    <p className="absolute right-0 top-full mt-1 max-w-[16rem] text-[0.6rem] text-red-400 whitespace-normal">
                      {loginError}
                    </p>
                  ) : null}
                </div>
              )}

              {/* Mobile / tablet menu toggle */}
              <motion.button
                id="mobile-menu-button"
                className="lg:hidden p-2 min-w-[44px] min-h-[44px] flex items-center justify-center"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav-menu"
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                style={{ color: 'rgba(237,232,220,0.7)' }}
              >
                <MenuIcon open={menuOpen} />
              </motion.button>
            </div>
          </div>

          {/* Mobile menu */}
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                id="mobile-nav-menu"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="lg:hidden overflow-hidden"
                style={{
                  background: 'rgba(11,10,8,0.97)',
                  borderTop: '1px solid rgba(201,169,110,0.1)',
                }}
              >
                <div className="px-6 py-6 flex flex-col gap-5">
                  {navLinks.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      style={{
                        fontFamily: "'Josefin Sans', sans-serif",
                        fontWeight: 300,
                        fontSize: '0.75rem',
                        letterSpacing: '0.25em',
                        textTransform: 'uppercase',
                        color: getSectionLink(activeSection) === link.id
                          ? 'rgba(201,169,110,0.9)'
                          : 'rgba(237,232,220,0.65)',
                        display: 'flex',
                        alignItems: 'center',
                        minHeight: 44,
                      }}
                      onClick={() => setMenuOpen(false)}
                    >
                      {link.label}
                    </a>
                  ))}
                  {user ? (
                    <>
                      <button
                        type="button"
                        onClick={() => { setMenuOpen(false); onProfileClick?.() }}
                        style={{
                          fontFamily: "'Josefin Sans', sans-serif",
                          fontWeight: 300,
                          fontSize: '0.75rem',
                          letterSpacing: '0.25em',
                          textTransform: 'uppercase',
                          color: '#C9A96E',
                          textAlign: 'left',
                          background: 'none',
                          border: 0,
                          minHeight: 44,
                        }}
                      >
                        Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => { onLogout(); setMenuOpen(false) }}
                        style={{
                          fontFamily: "'Josefin Sans', sans-serif",
                          fontWeight: 300,
                          fontSize: '0.75rem',
                          letterSpacing: '0.25em',
                          textTransform: 'uppercase',
                          color: 'rgba(237,232,220,0.65)',
                          textAlign: 'left',
                          background: 'none',
                          border: 0,
                          minHeight: 44,
                        }}
                      >
                        Logout
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); handleDiscordLogin() }}
                      style={{
                        fontFamily: "'Josefin Sans', sans-serif",
                        fontWeight: 400,
                        fontSize: '0.7rem',
                        letterSpacing: '0.25em',
                        textTransform: 'uppercase',
                        color: '#fff',
                        background: '#5865F2',
                        padding: '0.7rem 1.2rem',
                        borderRadius: '2px',
                        border: 0,
                      }}
                    >
                      {loginBusy ? 'Opening Discord…' : 'Login with Discord'}
                    </button>
                  )}
                  <a
                    href={SITE_DATA.twitterUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      fontFamily: "'Josefin Sans', sans-serif",
                      fontWeight: 400,
                      fontSize: '0.7rem',
                      letterSpacing: '0.25em',
                      textTransform: 'uppercase',
                      color: '#0B0A08',
                      background: '#C9A96E',
                      padding: '0.7rem 1.2rem',
                      borderRadius: '2px',
                      textDecoration: 'none',
                      textAlign: 'center',
                    }}
                    onClick={() => setMenuOpen(false)}
                  >
                    Follow Us On X
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.nav>
  )
}

function NavTopLink({ label, href, active }) {
  return (
    <motion.a
      href={href}
      style={{
        fontFamily: "'Josefin Sans', sans-serif",
        fontWeight: 300,
        fontSize: '0.68rem',
        letterSpacing: '0.18em',
        textTransform: 'uppercase',
        color: active ? 'rgba(201,169,110,0.95)' : 'rgba(237,232,220,0.5)',
        position: 'relative',
        paddingBottom: '2px',
        transition: 'color 0.3s ease',
      }}
      whileHover={{ color: 'rgba(237,232,220,1)', y: -1 }}
      transition={{ duration: 0.2 }}
    >
      {label}
      <motion.span
        animate={{ scaleX: active ? 1 : 0, opacity: active ? 1 : 0 }}
        transition={{ duration: 0.3 }}
        style={{
          position: 'absolute',
          bottom: -2,
          left: 0,
          right: 0,
          height: '1px',
          background: 'linear-gradient(90deg, transparent, #C9A96E, transparent)',
          transformOrigin: 'center',
          display: 'block',
        }}
      />
    </motion.a>
  )
}

function DiscordIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7913 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" />
    </svg>
  )
}

function XIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

function SoundIcon({ muted }) {
  if (muted) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M11 5L6 9H3v6h3l5 4V5z" />
        <line x1="22" y1="9" x2="16" y2="15" />
        <line x1="16" y1="9" x2="22" y2="15" />
      </svg>
    )
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 010 7" />
      <path d="M18.5 5.5a9 9 0 010 13" />
    </svg>
  )
}

function MenuIcon({ open }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      {open ? (
        <>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </>
      ) : (
        <>
          <line x1="3" y1="7" x2="21" y2="7" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="17" x2="21" y2="17" />
        </>
      )}
    </svg>
  )
}
