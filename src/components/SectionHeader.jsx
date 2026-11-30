import { motion } from 'framer-motion'
import { luxuryEase, viewportOnce } from '../lib/motion'

// The mono chapter line on its own, for sections whose header layout is
// custom (About, MVC, Map): same language as SectionHeader, one line.
export function ChapterLine({ index, label, align = 'center' }) {
  return (
    <div
      className={`flex items-center gap-3 mb-5 ${align === 'left' ? 'justify-start' : 'justify-center'}`}
      aria-hidden="true"
    >
      <span className="h-px w-8" style={{ background: 'rgba(201,169,110,0.5)' }} />
      <span
        className="font-['Josefin_Sans'] text-[0.6rem] tracking-[0.35em] uppercase"
        style={{ color: '#C9A96E' }}
      >
        {index} // {label}
      </span>
      <span className="h-px w-8" style={{ background: 'rgba(201,169,110,0.5)' }} />
    </div>
  )
}

// One fixed template for every section header (research: numbered chapters
// + mono metadata, so the page reads like a guided walk, not a grid of
// boxes). Every chapter carries the same three beats: a mono chapter line
// ("01 // ABOUT"), the display heading, and an optional one-line kicker.
// No hyphens in UI copy.
export function SectionHeader({ index, label, title, kicker, align = 'center' }) {
  const alignClass = align === 'left' ? 'text-left items-start' : 'text-center items-center'
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={viewportOnce}
      transition={{ duration: 0.7, ease: luxuryEase }}
      className={`flex flex-col ${alignClass} mb-12`}
    >
      <div className="flex items-center gap-3 mb-5" aria-hidden="true">
        <span className="h-px w-8" style={{ background: 'rgba(201,169,110,0.5)' }} />
        <span
          className="font-['Josefin_Sans'] text-[0.6rem] tracking-[0.35em] uppercase"
          style={{ color: '#C9A96E' }}
        >
          {index} // {label}
        </span>
        <span className="h-px w-8" style={{ background: 'rgba(201,169,110,0.5)' }} />
      </div>
      <h2
        className="heading-primary text-cream"
        style={{ fontSize: 'clamp(2rem, 4.5vw, 3.5rem)', lineHeight: 1.05 }}
      >
        {title}
      </h2>
      {kicker ? (
        <p
          className="font-['Josefin_Sans'] text-cream/50 text-sm max-w-xl leading-relaxed font-light mt-4"
          style={{ lineHeight: 1.85 }}
        >
          {kicker}
        </p>
      ) : null}
    </motion.div>
  )
}
