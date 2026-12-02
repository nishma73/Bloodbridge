import { useLayoutEffect, useRef, useState } from 'react'

// Widest content container used across pages (max-w-6xl) plus its px-4 padding.
const MAX_CONTENT_WIDTH = 1152
const START_Y = 78 // sit fully below the sticky navbar (60–64px tall)
const CELL_OFFSETS = [70, 150, 240] // scroll-driven "blood cells" trailing the drop

// Blood collection bag — local units, origin at the top of the centre port,
// i.e. exactly where the vertical tube hands the flow over to the bag.
const BAG_HALF_W = 70 // pouch half-width
const BAG_TOTAL_H = 210 // centre-port tip → sealed bottom-port tip
const BAG_MIN_WIDTH = 768 // hidden below this breakpoint
const BAG_MIN_FIT = 0.28 // hide rather than squeeze into a gutter that can't hold it
const CHAMBER = { x: -62, y: 24, w: 124, h: 164 } // clipped interior liquid area
const FILL_FROM = 0.75 // page scroll where the bag starts filling
const BASE_FILL = 0.03 // tiny resting level while the tube is still filling
const FULL_FILL = 0.9 // … rising to 90% full at the very bottom of the page

/** Builds a smooth serpentine path confined to the empty left margin corridor. */
function buildPath(width, height) {
  const contentLeft = (width - Math.min(width, MAX_CONTENT_WIDTH)) / 2 + 16
  const narrow = contentLeft < 50

  // Centre and amplitude stay inside the gutter (or the 16px page padding).
  // On mobile the drop + its glow must fit between x=0 and the cards at x=16.
  const center = narrow ? 8 : contentLeft * 0.42
  const amp = narrow ? 2 : Math.min(Math.max(contentLeft * 0.25, 8), 40)
  const scale = narrow ? 0.48 : 1

  // The bag lives in the left gutter, so it only renders where the gutter can
  // hold it without reaching the content column (hidden on mobile and on the
  // squeezed narrow layout, where the tube itself runs at 0.48 scale).
  const fit = Math.min(center, contentLeft - center) / BAG_HALF_W
  const showBag = width >= BAG_MIN_WIDTH && fit >= BAG_MIN_FIT
  const bagScale = showBag ? Math.min(fit, 1) : 0
  // Reserve room under the tube for the bag; otherwise the tube ends as before.
  const endY = Math.max(START_Y + 80, height - 28 - BAG_TOTAL_H * bagScale)

  const segments = Math.min(Math.max(Math.round((endY - START_Y) / 620), 3), 14)
  const seg = (endY - START_Y) / segments

  const xs = [center]
  for (let i = 1; i < segments; i += 1) {
    xs.push(center + (i % 2 === 1 ? amp : -amp))
  }
  xs.push(center)

  const r = (n) => Math.round(n * 10) / 10
  let d = `M ${r(xs[0])} ${r(START_Y)}`
  for (let i = 1; i < xs.length; i += 1) {
    const y0 = START_Y + (i - 1) * seg
    const y1 = START_Y + i * seg
    d += ` C ${r(xs[i - 1])} ${r(y0 + seg / 2)}, ${r(xs[i])} ${r(y1 - seg / 2)}, ${r(xs[i])} ${r(y1)}`
  }
  return {
    d,
    startX: xs[0],
    endX: r(xs[xs.length - 1]),
    endY,
    scale,
    bagScale,
    showBag,
  }
}

/**
 * Liquid surface inside the bag: a gently waved top edge closed off at the
 * chamber floor. `fill` is 0–1 of the chamber height, `phase` oscillates it.
 */
function liquidPathD(fill, phase) {
  const { x, y, w, h } = CHAMBER
  const surface = y + h - fill * h
  const amp = Math.max(0, Math.min(3, (fill - 0.05) * 10))
  const steps = 8
  const pts = []
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const wave = amp ? amp * Math.sin(t * Math.PI * 2 + phase) : 0
    pts.push([x + w * t, surface + wave])
  }
  const r = (n) => Math.round(n * 10) / 10
  let d = `M ${r(pts[0][0])} ${r(pts[0][1])}`
  for (let i = 1; i < steps; i += 1) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2
    const my = (pts[i][1] + pts[i + 1][1]) / 2
    d += ` Q ${r(pts[i][0])} ${r(pts[i][1])} ${r(mx)} ${r(my)}`
  }
  d += ` L ${r(pts[steps][0])} ${r(pts[steps][1])}`
  d += ` L ${r(x + w)} ${r(y + h)} L ${r(x)} ${r(y + h)} Z`
  return d
}

/**
 * Blood-flow journey: a glowing curved vein down the left margin with a
 * dimensional blood drop that travels along it and empties into a blood
 * collection bag at the bottom of the page, which fills over the last quarter
 * of the scroll. Every moving element is positioned from the page's actual
 * scroll position — there is no autoplay.
 */
export default function BloodFlow() {
  const svgRef = useRef(null)
  const flowRef = useRef(null)
  const dropRef = useRef(null)
  const cellRefs = useRef([])
  const liquidRef = useRef(null)
  const progressRef = useRef(0)
  const fillRef = useRef(0)
  const phaseRef = useRef(0)
  const paintKeyRef = useRef('')
  const waveRafRef = useRef(0)
  const scaleRef = useRef(1) // keeps the scroll listener in sync with responsive scaling
  const [geom, setGeom] = useState({
    d: '',
    startX: 0,
    endX: 0,
    endY: 0,
    scale: 1,
    bagScale: 0,
    showBag: false,
  })

  const readProgress = () => {
    const doc = document.documentElement
    const scrollable = doc.scrollHeight - window.innerHeight
    progressRef.current =
      scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0
  }

  // Writes the liquid surface straight to the DOM — no React re-render.
  const paintLiquid = () => {
    const el = liquidRef.current
    if (!el) return
    const key = `${fillRef.current.toFixed(3)}|${phaseRef.current.toFixed(3)}`
    if (key === paintKeyRef.current) return
    paintKeyRef.current = key
    el.setAttribute('d', liquidPathD(fillRef.current, phaseRef.current))
  }

  // Gentle time-based ripple on the surface; only runs while the bag fills.
  const tickWave = (t) => {
    waveRafRef.current = 0
    if (!liquidRef.current || fillRef.current <= 0.05) return
    phaseRef.current = (t || 0) / 700
    paintLiquid()
    waveRafRef.current = window.requestAnimationFrame(tickWave)
  }

  const syncWave = () => {
    if (!liquidRef.current || fillRef.current <= 0.05 || waveRafRef.current) return
    waveRafRef.current = window.requestAnimationFrame(tickWave)
  }

  // Direct attribute writes keep scrolling free of React re-renders.
  const render = () => {
    const flow = flowRef.current
    const drop = dropRef.current
    if (!flow || !drop) return

    const total = flow.getTotalLength()
    if (!total) return
    const p = progressRef.current
    const len = p * total

    // The traversed portion of the vein fills with blood.
    flow.setAttribute('stroke-dasharray', String(total))
    flow.setAttribute('stroke-dashoffset', String(total * (1 - p)))

    const at = (l) => flow.getPointAtLength(Math.min(total, Math.max(0, l)))
    const angleAt = (l) => {
      const a = at(l - 1)
      const b = at(l + 1)
      return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
    }

    // Head of the flow: the drop.
    const point = at(len)
    drop.setAttribute(
      'transform',
      `translate(${point.x} ${point.y}) rotate(${angleAt(len) + 90}) scale(${scaleRef.current})`,
    )

    // Trailing cells make the flow direction unambiguous; all scroll-linked.
    CELL_OFFSETS.forEach((offset, i) => {
      const cell = cellRefs.current[i]
      if (!cell) return
      const cellLength = len - offset
      if (cellLength < 6) {
        cell.setAttribute('opacity', '0')
        return
      }
      const cp = at(cellLength)
      cell.setAttribute(
        'transform',
        `translate(${cp.x} ${cp.y}) rotate(${angleAt(cellLength) + 90}) scale(${scaleRef.current})`,
      )
      cell.setAttribute('opacity', String([0.6, 0.38, 0.22][i]))
    })

    // The bag rests at a tiny base level while the blood travels down the
    // tube, then rises smoothly from ~3% to 90% full over the last quarter
    // of the scroll (smoothstep, so there is no linear "snap").
    if (liquidRef.current) {
      let fill = BASE_FILL
      if (p > FILL_FROM) {
        const t = Math.min(1, (p - FILL_FROM) / (1 - FILL_FROM))
        const smooth = t * t * (3 - 2 * t)
        fill = BASE_FILL + (FULL_FILL - BASE_FILL) * smooth
      }
      fillRef.current = fill
      paintLiquid()
      syncWave()
    } else {
      fillRef.current = 0
      paintKeyRef.current = ''
    }
  }

  const measure = () => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    const next = buildPath(rect.width, rect.height)
    setGeom((prev) =>
      prev.d === next.d &&
      prev.scale === next.scale &&
      prev.endX === next.endX &&
      prev.endY === next.endY &&
      prev.bagScale === next.bagScale &&
      prev.showBag === next.showBag
        ? prev
        : next,
    )
    render()
  }

  useLayoutEffect(() => {
    let renderRaf = 0
    let measureRaf = 0

    const scheduleRender = () => {
      if (renderRaf) return
      renderRaf = window.requestAnimationFrame(() => {
        renderRaf = 0
        readProgress()
        render()
      })
    }

    const scheduleMeasure = () => {
      if (measureRaf) return
      measureRaf = window.requestAnimationFrame(() => {
        measureRaf = 0
        readProgress()
        measure()
        render()
      })
    }

    readProgress()
    measure()
    render()

    window.addEventListener('scroll', scheduleRender, { passive: true })
    window.addEventListener('resize', scheduleMeasure)
    window.addEventListener('orientationchange', scheduleMeasure)

    let observer
    if (typeof ResizeObserver !== 'undefined' && svgRef.current) {
      observer = new ResizeObserver(scheduleMeasure) // catches route changes
      observer.observe(svgRef.current)
    }

    return () => {
      window.removeEventListener('scroll', scheduleRender)
      window.removeEventListener('resize', scheduleMeasure)
      window.removeEventListener('orientationchange', scheduleMeasure)
      if (observer) observer.disconnect()
      if (renderRaf) window.cancelAnimationFrame(renderRaf)
      if (measureRaf) window.cancelAnimationFrame(measureRaf)
      if (waveRafRef.current) window.cancelAnimationFrame(waveRafRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Re-position as soon as a new path has been committed to the DOM.
  useLayoutEffect(() => {
    scaleRef.current = geom.scale
    render()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geom.d, geom.scale])

  return (
    <svg
      ref={svgRef}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="bloodFlowGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F87171" />
          <stop offset="45%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
        <radialGradient id="bloodDropGradient" cx="35%" cy="25%" r="80%">
          <stop offset="0%" stopColor="#FF8A8A" />
          <stop offset="45%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#991B1B" />
        </radialGradient>
        <radialGradient id="bloodGlowGradient">
          <stop offset="0%" stopColor="rgba(220,38,38,0.4)" />
          <stop offset="100%" stopColor="rgba(220,38,38,0)" />
        </radialGradient>
        <linearGradient
          id="bloodBagLiquid"
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1={CHAMBER.y}
          x2="0"
          y2={CHAMBER.y + CHAMBER.h}
        >
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
        <linearGradient id="bloodBagGloss" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.5)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <clipPath id="bloodBagChamber">
          <rect x={CHAMBER.x} y={CHAMBER.y} width={CHAMBER.w} height={CHAMBER.h} rx="13" ry="13" />
        </clipPath>
        <filter id="bloodBagShadow" x="-40%" y="-20%" width="180%" height="150%">
          {/* Manual feDropShadow chain: renders identically everywhere */}
          <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="bagBlur" />
          <feOffset in="bagBlur" dy="5" result="bagOffset" />
          <feFlood floodColor="#4C0519" floodOpacity="0.16" />
          <feComposite in2="bagOffset" operator="in" result="bagShadow" />
          <feMerge>
            <feMergeNode in="bagShadow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="bloodBagLabelShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.5" result="labelBlur" />
          <feOffset in="labelBlur" dy="1" result="labelOffset" />
          <feFlood floodColor="#4C0519" floodOpacity="0.12" />
          <feComposite in2="labelOffset" operator="in" result="labelShadow" />
          <feMerge>
            <feMergeNode in="labelShadow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {geom.d && (
        <>
          {/* Soft glow around the vein */}
          <path
            d={geom.d}
            fill="none"
            stroke="rgba(220,38,38,0.16)"
            strokeWidth="11"
            strokeLinecap="round"
          />
          {/* Continuous visible pathway */}
          <path
            d={geom.d}
            fill="none"
            stroke="#F7BBC4"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Scroll-filled blood flow */}
          <path
            ref={flowRef}
            d={geom.d}
            fill="none"
            stroke="url(#bloodFlowGradient)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Starting point marker */}
          <circle
            cx={geom.startX}
            cy={START_Y}
            r="4.5"
            fill="#FFF5F7"
            stroke="#DC2626"
            strokeWidth="2"
          />

          {/* Cells trailing the drop — positions come from scroll progress */}
          {CELL_OFFSETS.map((_, i) => (
            <g
              key={i}
              ref={(el) => {
                cellRefs.current[i] = el
              }}
              transform="translate(-100 -100)"
              opacity="0"
            >
              <circle r={4 - i * 0.7} fill="#DC2626" />
            </g>
          ))}

          {/* The blood drop */}
          <g ref={dropRef} transform="translate(-100 -100)">
            <circle r="12" fill="url(#bloodGlowGradient)" />
            <path
              d="M0,-11 C3.8,-5.6 8,-1.8 8,2.6 A8,8 0 0 1 -8,2.6 C-8,-1.8 -3.8,-5.6 0,-11 Z"
              fill="url(#bloodDropGradient)"
              stroke="#991B1B"
              strokeWidth="0.8"
            />
            <ellipse cx="-2.3" cy="-1.2" rx="1.8" ry="2.6" fill="rgba(255,255,255,0.75)" />
          </g>

          {/* Blood collection bag — anchored to the tube's bottom endpoint */}
          {geom.showBag && (
            <g transform={`translate(${geom.endX} ${geom.endY}) scale(${geom.bagScale})`}>
              {/* Pouch body with a soft drop shadow */}
              <g filter="url(#bloodBagShadow)">
                <rect
                  x={-BAG_HALF_W}
                  y={16}
                  width={BAG_HALF_W * 2}
                  height={180}
                  rx={20}
                  ry={20}
                  fill="rgba(255,255,255,0.78)"
                  stroke="#E5E7EB"
                  strokeWidth={2}
                />
              </g>

              {/* Rising blood — clipped to the inner chamber */}
              <path
                ref={liquidRef}
                d={liquidPathD(BASE_FILL, 0)}
                clipPath="url(#bloodBagChamber)"
                fill="url(#bloodBagLiquid)"
              />
              {/* Glossy sheen down the chamber's left edge */}
              <rect
                x={CHAMBER.x}
                y={CHAMBER.y}
                width={30}
                height={CHAMBER.h}
                clipPath="url(#bloodBagChamber)"
                fill="url(#bloodBagGloss)"
              />

              {/* Subtle inner border */}
              <rect
                x={-65}
                y={21}
                width={130}
                height={170}
                rx={16}
                ry={16}
                fill="none"
                stroke="rgba(203,213,225,0.7)"
                strokeWidth={1}
              />

              {/* Centre label — layered above the liquid so it never drowns */}
              <rect
                x={-48}
                y={84}
                width={96}
                height={60}
                rx={8}
                ry={8}
                fill="#FFFFFF"
                stroke="#E5E7EB"
                strokeWidth={1}
                filter="url(#bloodBagLabelShadow)"
              />
              {/* Blood drop icon */}
              <g transform="translate(-33 114) scale(0.8)">
                <path
                  d="M0,-11 C3.8,-5.6 8,-1.8 8,2.6 A8,8 0 0 1 -8,2.6 C-8,-1.8 -3.8,-5.6 0,-11 Z"
                  fill="#DC2626"
                  stroke="#B91C1C"
                  strokeWidth={1}
                />
                <ellipse cx={-2.3} cy={-1.2} rx={1.8} ry={2.6} fill="rgba(255,255,255,0.6)" />
              </g>
              {/* Red badge with a white medical cross */}
              <rect x={26} y={90} width={18} height={18} rx={3.5} ry={3.5} fill="#DC2626" />
              <rect x={33.5} y={93.5} width={3} height={11} rx={1} fill="#FFFFFF" />
              <rect x={29.5} y={97.5} width={11} height={3} rx={1} fill="#FFFFFF" />
              {/* Label text bars */}
              <rect x={12} y={114} width={32} height={3.5} rx={1.75} fill="#E5E7EB" />
              <rect x={12} y={121} width={32} height={3.5} rx={1.75} fill="#E5E7EB" />
              <rect x={12} y={128} width={26} height={3.5} rx={1.75} fill="#E5E7EB" />
              <rect x={12} y={135} width={20} height={3.5} rx={1.75} fill="#E5E7EB" />

              {/* Top ports — the translucent centre port swallows the tube end */}
              <rect
                x={-6.5}
                y={-5}
                width={13}
                height={23}
                rx={3.5}
                ry={3.5}
                fill="rgba(255,255,255,0.55)"
                stroke="#E5E7EB"
                strokeWidth={1.2}
              />
              <rect
                x={-47.5}
                y={5}
                width={11}
                height={13}
                rx={3.5}
                ry={3.5}
                fill="rgba(255,255,255,0.92)"
                stroke="#E5E7EB"
                strokeWidth={1.2}
              />
              <rect x={-45.5} y={6.5} width={7} height={3} rx={1.5} fill="#FCA5A5" />
              <rect
                x={36.5}
                y={5}
                width={11}
                height={13}
                rx={3.5}
                ry={3.5}
                fill="rgba(255,255,255,0.92)"
                stroke="#E5E7EB"
                strokeWidth={1.2}
              />
              <rect x={38.5} y={6.5} width={7} height={3} rx={1.5} fill="#FCA5A5" />

              {/* Sealed bottom ports */}
              {[-34, 0, 34].map((px) => (
                <g key={`bag-port-${px}`}>
                  <rect
                    x={px - 5.5}
                    y={193}
                    width={11}
                    height={14}
                    rx={3.5}
                    ry={3.5}
                    fill="rgba(255,255,255,0.92)"
                    stroke="#E5E7EB"
                    strokeWidth={1.2}
                  />
                  <rect x={px - 3.5} y={202.5} width={7} height={3} rx={1.5} fill="#FCA5A5" />
                </g>
              ))}
            </g>
          )}
        </>
      )}
    </svg>
  )
}
