import { motion, MotionConfig } from 'framer-motion'
import { PARTNERSHIPS, SITE_DATA, TEAM } from '../data/siteData'
import { luxuryEase, viewportOnce } from '../lib/motion'
import { sanitizeUrl } from '../lib/sanitizeUrl'
import { ChapterLine } from '../components/SectionHeader'

const MOTTO_WORDS = ['SEARCH', 'FIND', 'CONN3CT']
const WORD_COLORS = ['#EDE8DC', '#C9A96E', '#EDE8DC']

function MottoWord({ word, color, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, filter: 'blur(10px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={viewportOnce}
      transition={{ duration: 0.9, delay: index * 0.18, ease: luxuryEase }}
      className="relative inline-block"
    >
      <motion.span
        style={{
          fontFamily: "'Josefin Sans', sans-serif",
          fontWeight: 100,
          fontSize: 'clamp(0.85rem, 3.5vw, 6rem)',
          color,
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          display: 'block',
          whiteSpace: 'nowrap',
          textShadow: index === 1 ? '0 0 18px rgba(201,169,110,0.22)' : 'none',
        }}
        whileHover={{ scale: 1.05, opacity: 0.9 }}
        transition={{ duration: 0.3 }}
      >
        {word}
      </motion.span>
    </motion.div>
  )
}

function StatSkeleton({ index }) {
  return (
    <div
      className="text-center p-6 animate-pulse motion-reduce:animate-none"
      style={{
        background: 'rgba(237,232,220,0.02)',
        border: '1px solid rgba(237,232,220,0.08)',
        borderRadius: 2,
        animationDelay: `${index * 0.08}s`,
      }}
      aria-hidden="true"
    >
      <div className="mx-auto mb-2 h-9 w-16 rounded-sm" style={{ background: 'rgba(237,232,220,0.08)' }} />
      <div className="mx-auto h-3 w-24 rounded-sm" style={{ background: 'rgba(237,232,220,0.05)' }} />
    </div>
  )
}

function StatItem({ value, label, color, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={viewportOnce}
      transition={{ delay: index * 0.1 + 0.3, duration: 0.5, ease: luxuryEase }}
      className="text-center p-6"
      style={{
        // Near-opaque: the fixed GlobalMascots layer shows through the
        // old 2% tint and the CM eagle read as covering the "1 Vision"
        // card. The card must be solid enough to keep its text readable
        // wherever the floating mascots drift behind it.
        background: 'rgba(11,10,8,0.96)',
        border: `1px solid color-mix(in srgb, ${color} 10%, transparent)`,
        borderRadius: 2,
      }}
    >
      <div
        className="mb-2"
        style={{
          fontFamily: "'Josefin Sans', sans-serif",
          fontWeight: 200,
          fontSize: 'clamp(1.8rem, 4vw, 2.5rem)',
          letterSpacing: '0.1em',
          color,
        }}
      >
        {value}
      </div>
      <div
        style={{
          fontFamily: "'Josefin Sans', sans-serif",
          fontWeight: 300,
          fontSize: '0.6rem',
          letterSpacing: '0.25em',
          textTransform: 'uppercase',
          color: 'var(--text-faint)',
        }}
      >
        {label}
      </div>
    </motion.div>
  )
}

function ActionCard({ item, index }) {
  return (
    <motion.div
      key={item.title}
      initial={{ opacity: 0, y: 28, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={viewportOnce}
      transition={{ delay: index * 0.12, duration: 0.7, ease: luxuryEase }}
      whileHover={{ y: -8, boxShadow: `0 24px 48px rgba(0,0,0,0.35), 0 0 32px ${item.color}22` }}
      className="p-8 relative overflow-hidden group gold-sheen"
      style={{
        border: `1px solid ${item.color}20`,
        // Near-opaque for the same reason as StatItem: floating mascot
        // art must not show through the card and muddy the text.
        background: 'rgba(11,10,8,0.96)',
        borderRadius: 2,
      }}
    >
      <div
        className="mb-5 flex h-14 w-14 items-center justify-center overflow-hidden"
        style={{
          border: `1px solid ${item.color}28`,
          background: 'rgba(0,0,0,0.35)',
        }}
      >
        <img src={item.icon} alt="" className="h-12 w-12 object-contain" />
      </div>
      <h3
        className="font-['Josefin_Sans'] text-lg mb-3 tracking-[0.16em] uppercase"
        style={{ color: item.color, fontWeight: 400 }}
      >
        {item.title}
      </h3>
      <p
        className="font-['Josefin_Sans'] text-sm leading-relaxed"
        style={{ color: 'rgba(237,232,220,0.55)', fontWeight: 300 }}
      >
        {item.desc}
      </p>
    </motion.div>
  )
}

const ACTION_CARDS = [
  {
    icon: '/icon-s.png',
    title: 'SEARCH',
    desc: 'We find projects and communities ready to grow together.',
    color: '#EDE8DC',
  },
  {
    icon: '/icon-f.png',
    title: 'FIND',
    desc: 'We identify strong connections between projects.',
    color: '#C9A96E',
  },
  {
    icon: '/icon-c.png',
    title: 'CONN3CT',
    desc: 'We build partnerships that help communities grow.',
    color: '#C9A96E',
  },
]

export function GoalsSection() {
  // Stats are derived from the same data the partner and team sections
  // render, so the counts can never drift from the lists on the page.
  const statsReady = PARTNERSHIPS.length > 0 && TEAM.length > 0
  const stats = [
    { value: `${PARTNERSHIPS.length}+`, label: 'Partner Communities', color: 'var(--cream)' },
    { value: `${TEAM.length}`, label: 'Team Members', color: 'var(--gold)' },
    { value: '∞', label: 'Connections Made', color: 'var(--cream-muted)' },
    { value: '1', label: 'Vision', color: 'var(--gold)' },
  ]
  const contactUrl = sanitizeUrl(SITE_DATA.contactUrl)
  const discordAccessUrl = sanitizeUrl(SITE_DATA.discordAccessUrl)

  return (
    <MotionConfig reducedMotion="user">
    <section
      id="connect"
      className="relative py-24 md:py-36 px-4 overflow-hidden"
    >
      {/* Lightweight CSS gradient — no Three.js canvas near footer */}
      <div
        className="absolute inset-0 z-[1] pointer-events-none"
        style={{
          background: `
            radial-gradient(ellipse 80% 50% at 50% 0%, rgba(201,169,110,0.07) 0%, transparent 60%),
            radial-gradient(ellipse 60% 60% at 50% 100%, rgba(237,232,220,0.04) 0%, transparent 70%)
          `,
        }}
      />

      <div className="max-w-7xl mx-auto relative z-[2]">
        {/* Motto */}
        <div className="text-center mb-20">
          <ChapterLine index="07" label="Connect" />
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={viewportOnce}
            transition={{ duration: 0.6, ease: luxuryEase }}
            className="tag-gold inline-flex mb-8">
            OUR MISSION
          </motion.div>

          <div className="flex flex-nowrap items-center justify-center gap-4 md:gap-10 w-full px-2">
            {MOTTO_WORDS.map((word, i) => (
              <div key={word} className="flex items-center shrink-0">
                <MottoWord word={word} color={WORD_COLORS[i]} index={i} />
              </div>
            ))}
          </div>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={viewportOnce}
            transition={{ duration: 0.7, delay: 0.8, ease: luxuryEase }}
            className="font-['Josefin_Sans'] text-base max-w-2xl mx-auto mt-8"
            style={{ color: 'var(--text-muted)', lineHeight: 1.85, fontWeight: 300 }}
          >
            CONN3CTIVITY connects Web3 projects and communities. We create partnerships that bring real value.
          </motion.p>
        </div>

        {/* Stats — counts derived from the partner and team data */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-20">
          {statsReady
            ? stats.map((stat, i) => (
                <StatItem key={stat.label} value={stat.value} label={stat.label} color={stat.color} index={i} />
              ))
            : stats.map((stat, i) => <StatSkeleton key={stat.label} index={i} />)}
        </div>

        {/* Action cards — full 3D tilt */}
        <div className="mt-20 grid md:grid-cols-3 gap-6">
          {ACTION_CARDS.map((item, i) => (
            <ActionCard key={item.title} item={item} index={i} />
          ))}
        </div>

        {/* Contact Banner */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewportOnce}
          transition={{ delay: 0.2, duration: 0.6, ease: luxuryEase }}
          className="mt-24 p-[1px] rounded-3xl relative overflow-hidden"
          style={{ background: 'linear-gradient(90deg, rgba(237,232,220,0.1), rgba(201,169,110,0.3), rgba(237,232,220,0.1))' }}
        >
          <div className="rounded-3xl p-8 md:p-12 relative overflow-hidden" style={{ background: 'rgba(11,10,8,0.9)', backdropFilter: 'blur(20px)' }}>
            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
              <div>
                <h3 className="font-orbitron font-bold text-xl md:text-2xl mb-3" style={{ color: 'var(--cream)' }}>
                  ENQUIRIES & ACCESS
                </h3>
                <p className="font-['Josefin_Sans'] text-sm md:text-base leading-relaxed max-w-xl font-light" style={{ color: 'var(--text-muted)' }}>
                  For enquiries, marketing, UGC, AMAs — or to request private Discord access.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                {contactUrl && (
                <motion.a
                  href={contactUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="flex items-center justify-center gap-3 px-8 py-4 font-orbitron font-bold text-sm tracking-widest whitespace-nowrap"
                  style={{
                    background: 'var(--gold)',
                    color: 'var(--void)',
                    boxShadow: '0 0 30px rgba(201,169,110,0.3)',
                    borderRadius: 3,
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                  CONTACT JASICH
                </motion.a>
                )}
                {discordAccessUrl && (
                <motion.a
                  href={discordAccessUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  className="flex items-center justify-center gap-3 px-8 py-4 font-['Josefin_Sans'] text-sm tracking-[0.2em] uppercase whitespace-nowrap"
                  style={{
                    border: '1px solid rgba(237,232,220,0.2)',
                    color: 'rgba(237,232,220,0.75)',
                    borderRadius: 3,
                  }}
                >
                  {SITE_DATA.discordLabel}
                </motion.a>
                )}
              </div>
            </div>
            
            {/* Background glow for the banner */}
            <div 
              className="absolute right-0 top-1/2 -translate-y-1/2 w-64 h-64 rounded-full pointer-events-none"
              style={{
                background: 'radial-gradient(circle, rgba(201,169,110,0.15) 0%, transparent 70%)',
                filter: 'blur(30px)'
              }}
            />
          </div>
        </motion.div>
      </div>
    </section>
    </MotionConfig>
  )
}
