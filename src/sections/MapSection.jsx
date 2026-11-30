import { useRef, useEffect, useState, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import STATIC_DATA from '../data/conn3ctors.json'
import { fetchConn3ctors, statusLabel, statusColor } from '../lib/api'
import { useLiveQuery } from '../hooks/useLiveQuery'
import { supabase, profileMatchFilter } from '../lib/supabase'
import { twitterProfileUrl, telegramProfileUrl } from '../lib/sanitizeUrl'
import { RadialBubbleMap } from '../components/map/RadialBubbleMap'
import { ChapterLine } from '../components/SectionHeader'

const FALLBACK_ROWS = (STATIC_DATA?.nodes || [])
  .filter(n => n.id !== 'main')
  .map(n => ({
    id: n.id,
    name: n.name,
    discord_handle: n.discordHandle || n.discord_handle,
    avatar: n.avatar,
    color: n.color,
    group: n.group || 1,
    x_handle: n.xHandle || n.x_handle || null,
    updated_at: null,
  }))

function rowsToMembers(rows) {
  return (rows || []).map(r => ({
    id: r.id,
    name: r.name,
    discordHandle: r.discord_handle,
    xHandle: r.x_handle || null,
    group: r.group || 1,
    color: r.color || '#C9A96E',
    avatar: r.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png',
  }))
}

function applyConn3ctorChange(payload, prev) {
  const list = Array.isArray(prev) ? [...prev] : []
  if (payload.eventType === 'DELETE') {
    return list.filter(r => r.id !== payload.old?.id)
  }
  const row = payload.new
  if (!row) return list
  const idx = list.findIndex(r => r.id === row.id)
  if (idx >= 0) list[idx] = row
  else list.push(row)
  return list
}

function normalizeCommunities(value) {
  if (Array.isArray(value)) return value
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

export function MapSection() {
  const containerRef = useRef(null)
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 })
  const [members, setMembers] = useState(() => rowsToMembers(FALLBACK_ROWS))
  const [selectedNode, setSelectedNode] = useState(null)
  const [selectedProfile, setSelectedProfile] = useState(null)
  const [profileState, setProfileState] = useState('idle')
  const [collapsed, setCollapsed] = useState(false)
  const [query, setQuery] = useState('')
  const [focusId, setFocusId] = useState(null)
  const [inView, setInView] = useState(true)
  const [isTouch] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(pointer: coarse)').matches
      : false,
  )
  const mapControlsRef = useRef(null)

  const {
    data: liveRows,
    status,
    realtime,
  } = useLiveQuery({
    fetcher: fetchConn3ctors,
    initial: FALLBACK_ROWS,
    table: 'conn3ctors',
    applyRealtime: applyConn3ctorChange,
    getUpdatedAt: (rows) => {
      if (!Array.isArray(rows) || !rows.length) return null
      return rows.reduce((max, r) => {
        const t = r.updated_at ? new Date(r.updated_at).getTime() : 0
        return t > max ? t : max
      }, 0) || null
    },
  })

  useEffect(() => {
    if (!Array.isArray(liveRows)) return
    if (!liveRows.length) return
    setMembers(rowsToMembers(liveRows))
  }, [liveRows])

  useEffect(() => {
    if (!containerRef.current) return
    const measure = () => {
      const r = containerRef.current?.getBoundingClientRect()
      if (r?.width > 40 && r?.height > 40) setDimensions({ width: r.width, height: r.height })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting && entry.intersectionRatio > 0.05),
      { threshold: [0, 0.05, 0.15] },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!selectedNode) {
      setSelectedProfile(null)
      setProfileState('idle')
      return
    }
    let active = true
    let channel = null

    const mapProfile = (data) => ({
      username: data.username || null,
      avatar_url: data.avatar_url || null,
      twitter: data.twitter || null,
      telegram: data.telegram || null,
      cm_type: data.cm_type || null,
      services: data.services || null,
      experience: data.experience || null,
      communities: normalizeCommunities(data.communities),
      role: data.role || null,
    })

    async function loadProfile() {
      setProfileState('loading')
      if (supabase) {
        try {
          const filter = profileMatchFilter(selectedNode.id)
          if (!filter) throw new Error('invalid profile id')
          const { data, error } = await supabase
            .from('profiles')
            .select('username,avatar_url,twitter,telegram,cm_type,services,experience,communities,role,discord_id,id')
            .or(filter)
            .maybeSingle()

          if (error) console.warn('Profile lookup:', error.message)
          if (active && data) {
            setSelectedProfile(mapProfile(data))
            setProfileState('ready')
            return
          }
        } catch (err) {
          console.warn('Error loading profile from Supabase:', err)
        }
      }

      if (!active) return
      try {
        let raw = null
        try { raw = localStorage.getItem(`profile_${selectedNode.id}`) } catch { /* private mode */ }
        if (raw) {
          const p = JSON.parse(raw)
          setSelectedProfile({
            username: p.username || null,
            avatar_url: p.avatar_url || p.avatarUrl || null,
            twitter: p.twitter || null,
            telegram: p.telegram || null,
            cm_type: p.cmType || p.cm_type || null,
            services: p.services || null,
            experience: p.experience || null,
            communities: normalizeCommunities(p.communities),
            role: p.role || null,
          })
          setProfileState('ready')
        } else {
          setSelectedProfile(null)
          setProfileState('empty')
        }
      } catch {
        setSelectedProfile(null)
        setProfileState('error')
      }
    }

    loadProfile()

    if (supabase) {
      channel = supabase
        .channel(`profile:${selectedNode.id}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'profiles' },
          (payload) => {
            const row = payload.new || payload.old
            if (!row) return
            if (row.discord_id !== selectedNode.id && row.id !== selectedNode.id) return
            if (payload.eventType === 'DELETE') {
              setSelectedProfile(null)
              setProfileState('empty')
              return
            }
            setSelectedProfile(mapProfile(payload.new))
            setProfileState('ready')
          },
        )
        .subscribe()
    }

    return () => {
      active = false
      if (channel) supabase?.removeChannel(channel)
    }
  }, [selectedNode])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setSelectedNode(null)
        setQuery('')
        setFocusId(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.cursor = 'default'
    }
  }, [])

  useEffect(() => {
    if (!selectedNode) return
    if (!members.some(m => m.id === selectedNode.id)) {
      setSelectedNode(null)
      setFocusId(null)
    }
  }, [members, selectedNode])

  useEffect(() => {
    if (!query) return undefined
    const onDown = (e) => {
      if (!e.target.closest('[data-map-search]')) setQuery('')
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [query])

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return members
      .filter(r =>
        r.name?.toLowerCase().includes(q) ||
        r.discordHandle?.toLowerCase().includes(q) ||
        r.xHandle?.toLowerCase().includes(q)
      )
      .slice(0, 8)
  }, [members, query])

  const focusNodeById = useCallback((id) => {
    const node = members.find(n => n.id === id)
    if (!node) return
    setCollapsed(false)
    setSelectedNode(node)
    setFocusId(id)
    setQuery('')
  }, [members])

  const toggleCollapse = useCallback(() => {
    setCollapsed(c => !c)
    setSelectedNode(null)
    setFocusId(null)
  }, [])

  const handleSelect = useCallback((member) => {
    if (!member) return
    setCollapsed(false)
    setSelectedNode(prev => (prev?.id === member.id ? null : member))
    setFocusId(member.id)
  }, [])

  const badgeLabel = statusLabel(status, { realtime })

  // Profile links are built from stored handles, never trusted raw: only
  // allowlisted handles become links, and Discord needs a numeric snowflake.
  const xUrl = selectedNode ? twitterProfileUrl(selectedNode.xHandle || selectedProfile?.twitter) : null
  const telegramUrl = selectedProfile?.telegram ? telegramProfileUrl(selectedProfile.telegram) : null
  const discordUrl = selectedNode && /^\d+$/.test(selectedNode.id)
    ? `https://discord.com/users/${selectedNode.id}`
    : null
  const profileAvatar = selectedProfile?.avatar_url || selectedNode?.avatar

  return (
    <section id="map" className="relative py-16 md:py-24 px-3 sm:px-4 overflow-hidden" style={{ background: '#07070b' }}>
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 80% 60% at 50% 45%, rgba(201,169,110,0.04) 0%, transparent 70%)',
        }}
      />

      <div className="max-w-7xl mx-auto relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="text-center mb-8"
        >
          <ChapterLine index="05" label="The Map" />
          <p className="font-['Josefin_Sans'] text-[0.6rem] tracking-[0.3em] uppercase text-center mb-4" style={{ color: 'rgba(237,232,220,0.3)' }}>Altitude 05 — from local to global</p>
          <div className="flex items-center justify-center gap-3 mb-5">
            <div
              className="inline-flex px-3 py-1 rounded-full font-['Josefin_Sans'] text-[0.6rem] tracking-[0.35em] uppercase"
              style={{ background: 'rgba(201,169,110,0.08)', border: '1px solid rgba(201,169,110,0.2)', color: '#C9A96E' }}
            >
              ROLE: CONN3CTOR
            </div>
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-['Josefin_Sans'] text-[0.55rem] tracking-widest uppercase"
              style={{
                background: `${statusColor(status)}14`,
                border: `1px solid ${statusColor(status)}40`,
                color: statusColor(status),
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: statusColor(status) }} />
              {badgeLabel}
            </div>
          </div>

          <h2
            className="font-['Josefin_Sans'] font-light tracking-[0.25em] text-4xl md:text-5xl mb-4"
            style={{ color: 'var(--cream)' }}
          >
            CONN3CTION MAP
          </h2>
          <p
            className="font-['Josefin_Sans'] text-[0.65rem] tracking-[0.3em] uppercase max-w-lg mx-auto mb-6"
            style={{ color: 'rgba(237,232,220,0.3)' }}
          >
            {isTouch
              ? 'Drag to pan · Pinch to zoom · Tap a bubble to view a profile'
              : 'Drag to pan · Ctrl+scroll to zoom · Shift+drag to stretch · Double-click to reset'}
          </p>

          <div className="relative max-w-md mx-auto" data-map-search>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Conn3ctors…"
              aria-label="Search Conn3ctors"
              className="w-full px-4 py-3 min-h-[44px] rounded-full font-['Josefin_Sans'] text-sm outline-none"
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(201,169,110,0.22)',
                color: 'var(--cream)',
              }}
            />
            {matches.length > 0 && (
              <div
                className="absolute left-0 right-0 mt-2 rounded-2xl overflow-hidden z-20 text-left"
                style={{
                  background: 'rgba(11,10,8,0.96)',
                  border: '1px solid rgba(201,169,110,0.2)',
                  boxShadow: '0 20px 40px rgba(0,0,0,0.55)',
                }}
              >
                {matches.map(m => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => focusNodeById(m.id)}
                    className="w-full px-4 py-3 min-h-[44px] flex items-center gap-3 hover:bg-white/5 text-left"
                  >
                    <img src={m.avatar} alt="" className="w-8 h-8 rounded-lg object-cover" />
                    <span className="min-w-0">
                      <span className="block font-['Josefin_Sans'] text-sm truncate" style={{ color: 'var(--cream)' }}>
                        {m.name}
                      </span>
                      <span className="block font-['Josefin_Sans'] text-[0.55rem] tracking-widest uppercase truncate" style={{ color: 'rgba(237,232,220,0.4)' }}>
                        {m.discordHandle}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, delay: 0.12 }}
          ref={containerRef}
          className="w-full relative overflow-hidden"
          style={{
            // The map block must fit in one viewport together with its
            // header: at 72vh the container bottom sat ~110px below the
            // fold at 1920x998, so the top-anchored profile card and the
            // bottom-anchored Reset could never be seen together. Cap the
            // height at the viewport minus the header (~430px) as well.
            height: 'clamp(400px, min(62vh, calc(100dvh - 430px)), 720px)',
            borderRadius: 20,
            background: '#0a0a0e',
            border: '1px solid rgba(255,255,255,0.06)',
            boxShadow: '0 40px 80px rgba(0,0,0,0.7)',
          }}
        >
          {/* Arkham-style depth polygon behind the graph */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `
                radial-gradient(ellipse 55% 50% at 50% 48%, rgba(40,40,52,0.55) 0%, transparent 70%),
                radial-gradient(ellipse 30% 28% at 50% 48%, rgba(201,169,110,0.04) 0%, transparent 70%)
              `,
            }}
          />

          {dimensions.width > 40 && (
          <RadialBubbleMap
            members={members}
            width={dimensions.width}
            height={dimensions.height}
            collapsed={collapsed}
            selectedId={selectedNode?.id || null}
            focusId={focusId}
            active={inView}
            onSelect={handleSelect}
            onHubClick={toggleCollapse}
            controlsRef={mapControlsRef}
          />
          )}

          <AnimatePresence>
            {collapsed && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full pointer-events-none"
                style={{
                  background: 'rgba(61,214,140,0.1)',
                  border: '1px solid rgba(61,214,140,0.3)',
                  color: '#3dd68c',
                  fontFamily: "'Josefin Sans', sans-serif",
                  fontSize: '0.55rem',
                  letterSpacing: '0.28em',
                  textTransform: 'uppercase',
                }}
              >
                Tap logo to expand
              </motion.div>
            )}
          </AnimatePresence>

          <div
            className="absolute top-4 left-4 pointer-events-none flex items-center gap-2"
            style={{
              fontFamily: "'Josefin Sans', sans-serif",
              fontSize: '0.45rem',
              letterSpacing: '0.28em',
              textTransform: 'uppercase',
              color: 'rgba(201,169,110,0.4)',
            }}
          >
            <span>{members.length} Conn3ctors</span>
            <span style={{ color: 'rgba(201,169,110,0.45)' }}>live map</span>
          </div>

          {/* Zoom / reset controls. On mobile they stay top-right (the
              profile card is a bottom sheet there, so nothing overlaps).
              On desktop the profile card anchors top-right, so the
              controls move to bottom-right — both stay clickable at once
              while a profile is open. */}
          <div className="absolute top-4 right-4 z-20 flex flex-col gap-1.5 md:top-auto md:bottom-4">
            <button
              type="button"
              title="Zoom in"
              aria-label="Zoom in"
              onClick={() => mapControlsRef.current?.zoomIn()}
              className="w-11 h-11 flex items-center justify-center"
              style={{
                background: 'rgba(11,10,8,0.72)',
                border: '1px solid rgba(201,169,110,0.28)',
                color: '#C9A96E',
                borderRadius: 4,
                fontFamily: "'Josefin Sans', sans-serif",
                fontSize: '1rem',
                lineHeight: 1,
              }}
            >
              +
            </button>
            <button
              type="button"
              title="Zoom out"
              aria-label="Zoom out"
              onClick={() => mapControlsRef.current?.zoomOut()}
              className="w-11 h-11 flex items-center justify-center"
              style={{
                background: 'rgba(11,10,8,0.72)',
                border: '1px solid rgba(201,169,110,0.28)',
                color: '#C9A96E',
                borderRadius: 4,
                fontFamily: "'Josefin Sans', sans-serif",
                fontSize: '1rem',
                lineHeight: 1,
              }}
            >
              −
            </button>
            <button
              type="button"
              title="Reset view"
              aria-label="Reset view"
              onClick={() => mapControlsRef.current?.reset()}
              className="w-11 h-11 flex items-center justify-center"
              style={{
                background: 'rgba(11,10,8,0.72)',
                border: '1px solid rgba(201,169,110,0.28)',
                color: '#C9A96E',
                borderRadius: 4,
                fontFamily: "'Josefin Sans', sans-serif",
                fontSize: '1rem',
                lineHeight: 1,
              }}
            >
              ↺
            </button>
          </div>

          <AnimatePresence>
            {selectedNode && !collapsed && (
              <motion.div
                key={selectedNode.id}
                role="dialog"
                aria-modal="true"
                aria-label={`${selectedNode.name} profile`}
                initial={{ opacity: 0, y: '100%' }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: '100%' }}
                transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                // Desktop: anchor to the TOP-right of the map container,
                // not the bottom — the container's bottom can sit below
                // the viewport fold, leaving the card's lower half
                // unreachable. The map's top is in view whenever a node
                // is selected, so top-anchoring keeps the whole card
                // visible; the height is also clamped to the viewport.
                className="absolute inset-x-0 bottom-0 z-50 max-h-[70vh] overflow-y-auto rounded-t-[20px] md:inset-x-auto md:top-6 md:bottom-auto md:right-6 md:w-[320px] md:max-h-[min(calc(100%-3rem),calc(100dvh-7rem))] md:rounded-[20px]"
                style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
              >
                <div
                  className="rounded-t-[20px] md:rounded-[20px] relative overflow-hidden"
                  style={{
                    background: 'linear-gradient(145deg, rgba(255,255,255,0.065) 0%, rgba(255,255,255,0.018) 100%)',
                    border: '1px solid rgba(255,255,255,0.09)',
                    boxShadow: `0 24px 48px rgba(0,0,0,0.75), 0 0 28px ${selectedNode.color}18`,
                    backdropFilter: 'blur(24px)',
                  }}
                >
                  {/* Bottom sheet grab handle on mobile */}
                  <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20 md:hidden" aria-hidden="true" />
                  <div
                    className="absolute top-0 left-0 right-0 h-px"
                    style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent)' }}
                  />

                  <div className="p-5">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="relative flex-shrink-0">
                        <img
                          src={profileAvatar}
                          alt={selectedNode.name}
                          className="w-14 h-14 rounded-xl object-cover"
                          style={{ border: `2px solid ${selectedNode.color}55` }}
                        />
                        <div
                          className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full"
                          style={{ background: '#22c55e', border: '2px solid #07070b' }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div
                          className="font-['Josefin_Sans'] font-semibold text-base tracking-wide truncate"
                          style={{ color: 'var(--cream)' }}
                        >
                          {selectedNode.name}
                        </div>
                        <div
                          className="font-['Josefin_Sans'] text-[0.58rem] tracking-[0.2em] uppercase truncate"
                          style={{ color: 'rgba(237,232,220,0.38)' }}
                        >
                          {selectedNode.discordHandle}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedNode(null)}
                        aria-label="Close profile"
                        className="flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center"
                        style={{ background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.35)' }}
                      >
                        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mb-4">
                      <div
                        className="px-2.5 py-1 rounded-full font-['Josefin_Sans'] text-[0.48rem] tracking-[0.28em] uppercase"
                        style={{
                          background: `${selectedNode.color}14`,
                          border: `1px solid ${selectedNode.color}38`,
                          color: selectedNode.color,
                        }}
                      >
                        Conn3ctor
                      </div>
                      {discordUrl && (
                        <a
                          href={discordUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
                          style={{
                            background: 'rgba(88,101,242,0.12)',
                            border: '1px solid rgba(88,101,242,0.35)',
                            color: '#9aa3ff',
                            fontSize: '0.48rem',
                            letterSpacing: '0.15em',
                            fontFamily: "'Josefin Sans', sans-serif",
                            textDecoration: 'none',
                          }}
                        >
                          Discord
                        </a>
                      )}
                      {xUrl && (
                        <a
                          href={xUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
                          style={{
                            background: 'rgba(255,255,255,0.05)',
                            border: '1px solid rgba(255,255,255,0.09)',
                            color: 'rgba(237,232,220,0.65)',
                            fontSize: '0.48rem',
                            letterSpacing: '0.15em',
                            fontFamily: "'Josefin Sans', sans-serif",
                            textDecoration: 'none',
                          }}
                        >
                          <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                          </svg>
                          @{xUrl.replace('https://x.com/', '')}
                        </a>
                      )}
                    </div>

                    {profileState === 'loading' && (
                      <div className="pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                        <div className="font-['Josefin_Sans'] text-[0.52rem] tracking-widest uppercase" style={{ color: 'rgba(237,232,220,0.45)' }}>
                          Loading profile...
                        </div>
                      </div>
                    )}

                    {selectedProfile && (
                      <div className="space-y-2 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                        {selectedProfile.role && (
                          <div className="font-['Josefin_Sans'] text-[0.53rem] tracking-widest" style={{ color: 'rgba(237,232,220,0.45)' }}>
                            <span style={{ color: '#C9A96E' }}>ROLE </span>{selectedProfile.role}
                          </div>
                        )}
                        {selectedProfile.cm_type && (
                          <div className="font-['Josefin_Sans'] text-[0.53rem] tracking-widest" style={{ color: 'rgba(237,232,220,0.45)' }}>
                            <span style={{ color: '#C9A96E' }}>CM TYPE </span>{selectedProfile.cm_type}
                          </div>
                        )}
                        {selectedProfile.experience && (
                          <div className="font-['Josefin_Sans'] text-[0.53rem] tracking-widest" style={{ color: 'rgba(237,232,220,0.45)' }}>
                            <span style={{ color: '#C9A96E' }}>EXP </span>{selectedProfile.experience}
                          </div>
                        )}
                        {selectedProfile.services && (
                          <div className="font-['Josefin_Sans'] text-[0.53rem] tracking-widest" style={{ color: 'rgba(237,232,220,0.45)' }}>
                            <span style={{ color: '#C9A96E' }}>SERVICES </span>{selectedProfile.services}
                          </div>
                        )}
                        {telegramUrl && (
                          <a
                            href={telegramUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 font-['Josefin_Sans'] text-[0.5rem] tracking-widest"
                            style={{ color: '#0088cc', textDecoration: 'none' }}
                          >
                            TG {selectedProfile.telegram}
                          </a>
                        )}
                        {selectedProfile.communities.filter(Boolean).length > 0 && (
                          <div className="pt-1 flex flex-wrap gap-1.5">
                            {selectedProfile.communities.filter(Boolean).slice(0, 5).map((community, idx) => (
                              <span
                                key={`${community}-${idx}`}
                                className="px-2 py-0.5 rounded-full font-['Josefin_Sans'] text-[0.42rem] tracking-widest uppercase"
                                style={{
                                  color: '#C9A96E',
                                  border: '1px solid rgba(201,169,110,0.35)',
                                  background: 'rgba(201,169,110,0.08)',
                                }}
                              >
                                {community}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {profileState !== 'loading' && !selectedProfile && (
                      <div className="pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                        <div className="font-['Josefin_Sans'] text-[0.52rem] tracking-widest uppercase" style={{ color: 'rgba(237,232,220,0.35)' }}>
                          No extended profile yet
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  )
}
