import { useEffect, useState } from 'react'

// Compute the capability flags from the live viewport (M4: the old version
// read window.innerWidth once in a useMemo and never updated, so rotating
// a phone or resizing a desktop window left Lenis and the ambient effects
// on the wrong settings for the rest of the session).
function computeCapability() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const width = typeof window !== 'undefined' ? window.innerWidth : 1024
  const isAppleWatch = /Watch/.test(ua)
  const isMobile = /iPhone|Android|iPad|Mobile/i.test(ua) || width < 768
  const isTablet = width >= 768 && width < 1024
  const isDesktop = width >= 1024
  const isHighEnd = isDesktop && !isMobile && !isAppleWatch

  const textureScale = isAppleWatch ? 0.25 : isMobile ? 0.5 : isTablet ? 0.75 : 1.0
  const pixelRatio = isAppleWatch ? 1 : isMobile ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2)
  const fov = isMobile ? 85 : isTablet ? 75 : 60
  const enablePostProcessing = isHighEnd
  const enableBloom = isHighEnd
  const particleCount = isAppleWatch ? 20 : isMobile ? 50 : isTablet ? 150 : 300
  const geometryDetail = isAppleWatch ? 4 : isMobile ? 8 : 16

  return {
    isAppleWatch,
    isMobile,
    isTablet,
    isDesktop,
    isHighEnd,
    textureScale,
    pixelRatio,
    fov,
    enablePostProcessing,
    enableBloom,
    particleCount,
    geometryDetail,
  }
}

export function useDeviceCapability() {
  const [capability, setCapability] = useState(computeCapability)

  useEffect(() => {
    let raf = 0
    const onChange = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        setCapability(computeCapability())
      })
    }
    window.addEventListener('resize', onChange)
    window.addEventListener('orientationchange', onChange)
    return () => {
      window.removeEventListener('resize', onChange)
      window.removeEventListener('orientationchange', onChange)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return capability
}
