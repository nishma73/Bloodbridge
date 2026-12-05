import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

export function PageTransition({ children, className = '' }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? undefined : { opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function FadeInSection({ children, delay = 0, className = '' }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function AnimatedCounter({ value = 0, duration = 700, suffix = '' }) {
  const target = Number(value) || 0
  const reduced = useReducedMotion()
  const [display, setDisplay] = useState(reduced ? target : 0)

  useEffect(() => {
    if (reduced) {
      setDisplay(target)
      return
    }
    let rafId = null
    const start = performance.now()
    const from = 0

    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1)
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(from + (target - from) * eased))
      if (progress < 1) {
        rafId = requestAnimationFrame(step)
      }
    }

    rafId = requestAnimationFrame(step)
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [target, duration, reduced])

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  )
}

/**
 * Animated 3D-style SVG blood drop with floating bubbles, soft pulse halo,
 * and gentle ECG heartbeat waveform. Respects reduced-motion automatically.
 */
export function BloodDropHeroGraphic() {
  const reduced = useReducedMotion()

  const bubbles = [
    { cx: 92, cy: 188, r: 7, delay: 0, dur: 4.2 },
    { cx: 224, cy: 170, r: 9, delay: 1.1, dur: 4.8 },
    { cx: 76, cy: 120, r: 5, delay: 0.6, dur: 3.9 },
    { cx: 238, cy: 112, r: 6, delay: 1.9, dur: 4.5 },
    { cx: 196, cy: 64, r: 4.5, delay: 0.4, dur: 3.6 },
    { cx: 116, cy: 76, r: 5.5, delay: 2.2, dur: 4.1 },
  ]

  return (
    <div className="relative mx-auto flex h-[300px] w-[300px] items-center justify-center sm:h-[340px] sm:w-[340px]">
      {/* Ambient soft glow rings */}
      <div
        className={`absolute h-64 w-64 rounded-full bg-gradient-to-tr from-primary/15 via-coral/15 to-softpink blur-2xl ${
          reduced ? '' : 'animate-soft-pulse'
        }`}
        aria-hidden="true"
      />
      <div
        className="absolute h-56 w-56 rounded-full border border-primary/10 bg-white/40 backdrop-blur-sm"
        aria-hidden="true"
      />

      {/* Subtle Heartbeat ECG line behind the drop */}
      <svg
        viewBox="0 0 320 90"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 opacity-45"
        aria-hidden="true"
      >
        <path
          d="M0,45 L65,45 L82,45 L95,22 L108,68 L122,12 L138,76 L152,36 L166,45 L220,45 L234,30 L246,58 L258,45 L320,45"
          fill="none"
          stroke="#D94352"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="460"
          className={reduced ? '' : 'animate-ecg-pulse'}
        />
      </svg>

      {/* Floating 3D Blood Drop SVG */}
      <motion.svg
        viewBox="0 0 310 310"
        className="relative z-10 h-full w-full drop-shadow-[0_22px_34px_rgba(166,30,50,0.24)]"
        animate={reduced ? undefined : { y: [0, -11, 0] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
        role="img"
        aria-label="BloodBridge animated blood drop illustration"
      >
        <defs>
          {/* Main 3D Crimson-Coral gradient */}
          <radialGradient id="bbDropGrad" cx="38%" cy="34%" r="68%">
            <stop offset="0%" stopColor="#FF7582" />
            <stop offset="42%" stopColor="#D94352" />
            <stop offset="82%" stopColor="#A61E32" />
            <stop offset="100%" stopColor="#6D101E" />
          </radialGradient>

          {/* Gloss highlight gradient */}
          <linearGradient id="bbGloss" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.05" />
          </linearGradient>

          {/* Inner rim glow */}
          <linearGradient id="bbRim" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFB4BD" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          {/* Bubble gradient */}
          <radialGradient id="bbBubble" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#FDA4AF" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#D94352" stopOpacity="0.2" />
          </radialGradient>
        </defs>

        {/* Floating micro-bubbles */}
        {bubbles.map((b, i) => (
          <motion.circle
            key={i}
            cx={b.cx}
            cy={b.cy}
            r={b.r}
            fill="url(#bbBubble)"
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="1"
            animate={
              reduced
                ? undefined
                : {
                    y: [0, -22, 0],
                    opacity: [0.35, 0.9, 0.35],
                    scale: [0.92, 1.08, 0.92],
                  }
            }
            transition={{
              duration: b.dur,
              delay: b.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}

        {/* Soft ground shadow */}
        <motion.ellipse
          cx="155"
          cy="272"
          rx="48"
          ry="10"
          fill="#A61E32"
          fillOpacity="0.14"
          animate={reduced ? undefined : { rx: [48, 40, 48], opacity: [0.16, 0.09, 0.16] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Primary 3D Blood Drop Body */}
        <path
          d="M155 44 C155 44 82 134 82 190 C82 230.3 114.7 263 155 263 C195.3 263 228 230.3 228 190 C228 134 155 44 155 44 Z"
          fill="url(#bbDropGrad)"
        />

        {/* Subtle bottom rim reflection */}
        <path
          d="M155 48 C155 48 86 135 86 190 C86 228 117 259 155 259 C193 259 224 228 224 190 C224 135 155 48 155 48 Z"
          fill="none"
          stroke="url(#bbRim)"
          strokeWidth="3"
        />

        {/* 3D Specular Highlight on upper-left */}
        <path
          d="M126 122 C110 148 102 174 106 198 C108 208 116 210 120 201 C124 185 129 158 140 132 C143 124 132 114 126 122 Z"
          fill="url(#bbGloss)"
        />
        <circle cx="136" cy="105" r="5" fill="#FFFFFF" fillOpacity="0.72" />

        {/* Embedded Healthcare Plus / Heartbeat Emblem */}
        <g transform="translate(155, 192)">
          <circle r="24" fill="#FFFFFF" fillOpacity="0.16" />
          <path
            d="M-5 -14 H5 V-5 H14 V5 H5 V14 H-5 V5 H-14 V-5 H-5 Z"
            fill="#FFFFFF"
            fillOpacity="0.94"
          />
        </g>
      </motion.svg>
    </div>
  )
}

export function SkeletonCard({ lines = 3, className = '' }) {
  return (
    <div className={`card animate-pulse p-5 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="h-5 w-24 rounded-full bg-slate-200" />
        <div className="h-5 w-16 rounded-full bg-slate-100" />
      </div>
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className={`h-3.5 rounded-lg bg-slate-200/80 ${
              idx === lines - 1 ? 'w-2/3' : 'w-full'
            }`}
          />
        ))}
      </div>
    </div>
  )
}

export function DashboardSkeleton({ cards = 4 }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="h-8 w-56 animate-pulse rounded-xl bg-slate-200" />
          <div className="h-4 w-80 animate-pulse rounded-lg bg-slate-100" />
        </div>
        <div className="h-10 w-36 animate-pulse rounded-xl bg-slate-200" />
      </div>
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="card animate-pulse p-5">
            <div className="h-3.5 w-24 rounded bg-slate-200" />
            <div className="mt-3 h-8 w-16 rounded-lg bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <SkeletonCard lines={4} />
        <SkeletonCard lines={4} />
      </div>
    </div>
  )
}
