// Optimized React Bits <Dock /> — GPU transform-only magnification with zero layout reflows
import { useEffect, useRef } from 'react'
import './Dock.css'

const SIDES = ['bottom', 'top', 'left', 'right']

const THEMES = {
  light: {
    '--dock-panel': 'rgba(255, 255, 255, 0.92)',
    '--dock-panel-edge': '#dbe7fb',
    '--dock-panel-shadow': '0 12px 28px -12px rgba(37, 99, 235, 0.16), 0 2px 8px -2px rgba(15, 23, 42, 0.06)',
    '--dock-tile': 'linear-gradient(180deg, #ffffff 0%, #f1f6ff 100%)',
    '--dock-tile-edge': '#dce7fa',
    '--dock-tile-shadow': '0 2px 6px -2px rgba(37, 99, 235, 0.12)',
    '--dock-active-tile': '#2563eb',
    '--dock-active-edge': '#1d4ed8',
    '--dock-active-ink': '#ffffff',
    '--dock-ink': '#3b5276',
    '--dock-label': '#ffffff',
    '--dock-label-ink': '#0f172a',
    '--dock-dot': '#2563eb',
    '--dock-separator': '#dbe7fb',
    '--dock-press': 'brightness(0.95)',
  },
  dark: {
    '--dock-panel': 'rgba(17, 27, 46, 0.92)',
    '--dock-panel-edge': '#1e2f4d',
    '--dock-panel-shadow': '0 18px 36px -14px rgba(0, 0, 0, 0.65)',
    '--dock-tile': 'linear-gradient(180deg, #1b2a46 0%, #142038 100%)',
    '--dock-tile-edge': '#283d66',
    '--dock-tile-shadow': '0 2px 8px -2px rgba(0, 0, 0, 0.45)',
    '--dock-active-tile': '#3b82f6',
    '--dock-active-edge': '#60a5fa',
    '--dock-active-ink': '#ffffff',
    '--dock-ink': '#94a3b8',
    '--dock-label': '#152238',
    '--dock-label-ink': '#f1f5f9',
    '--dock-dot': '#60a5fa',
    '--dock-separator': '#1e2f4d',
    '--dock-press': 'brightness(0.88)',
  },
}

const hasBadge = badge => badge !== undefined && badge !== null && badge !== false && badge !== 0

export default function Dock({
  items = [],
  position = 'left',
  theme = 'light',
  baseItemSize = 44,
  magnification = 58,
  distance = 130,
  panelHeight = 62,
  gap = 8,
  roundness = 0.55,
  spring = { stiffness: 260, damping: 24 },
  bounce = true,
  showLabels = true,
  showIndicators = true,
  showBadges = true,
  badgeColor = '#2563eb',
  accentColor = '#2563eb',
  className = '',
  style,
}) {
  const rootRef = useRef(null)
  const itemRefs = useRef([])
  const actionsRef = useRef(null)

  const side = SIDES.includes(position) ? position : 'left'
  const vertical = side === 'left' || side === 'right'
  const base = Math.max(24, baseItemSize)
  const peak = Math.max(base, magnification)
  const thickness = Math.max(base, panelHeight)

  const settingsRef = useRef({
    items,
    side,
    vertical,
    base,
    peak,
    gap,
    distance: Math.max(1, distance),
    stiffness: spring?.stiffness ?? 260,
    damping: spring?.damping ?? 24,
    bounce,
  })
  settingsRef.current = {
    items,
    side,
    vertical,
    base,
    peak,
    gap,
    distance: Math.max(1, distance),
    stiffness: spring?.stiffness ?? 260,
    damping: spring?.damping ?? 24,
    bounce,
  }

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const motion = new Map()
    const pointer = { x: 0, y: 0, inside: false }
    let focused = -1
    let raf = 0
    let last = 0
    let alive = true

    const entry = index => {
      let state = motion.get(index)
      if (!state) {
        state = {
          scale: 1,
          vel: 0,
          hop: 0,
          hopVel: 0,
          hopping: false,
          shift: 0,
          drawn: '',
        }
        motion.set(index, state)
      }
      return state
    }

    const tick = now => {
      raf = 0
      if (!alive) return
      const s = settingsRef.current
      const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000))
      last = now

      const rect = root.getBoundingClientRect()
      const center = s.vertical ? rect.top + rect.height / 2 : rect.left + rect.width / 2
      const spans = s.items.map(item => (item?.separator ? 1 : s.base))
      let cursor = -(spans.reduce((acc, span) => acc + span, 0) + s.gap * Math.max(0, spans.length - 1)) / 2
      const rest = spans.map(span => {
        const mid = cursor + span / 2
        cursor += span + s.gap
        return mid
      })

      let focus = null
      if (pointer.inside) focus = (s.vertical ? pointer.y : pointer.x) - center
      else if (rest[focused] !== undefined) focus = rest[focused]

      const maxScale = s.peak / s.base
      let moving = false

      // First pass: update spring scales
      const scales = s.items.map((item, index) => {
        if (item?.separator) return 1
        const state = entry(index)
        const reach = focus === null ? 1 : Math.abs(focus - rest[index]) / s.distance
        const target = 1 + (maxScale - 1) * (reach < 1 ? Math.cos((reach * Math.PI) / 2) ** 2 : 0)

        if (reduce) {
          state.scale = target
          state.vel = 0
        } else {
          // Single stable semi-implicit Euler step — fast, zero sub-step loop overhead
          const accel = s.stiffness * (target - state.scale) - s.damping * state.vel
          state.vel += accel * dt
          state.scale += state.vel * dt

          if (state.hopping) {
            state.hopVel -= 420 * dt
            state.hop += state.hopVel * dt
            if (state.hop <= 0) {
              state.hop = 0
              state.hopVel = 0
              state.hopping = false
            }
          }
        }

        if (Math.abs(state.vel) < 0.002 && Math.abs(target - state.scale) < 0.002) {
          state.scale = target
          state.vel = 0
        } else {
          moving = true
        }
        if (state.hopping) moving = true
        return Math.max(1, state.scale)
      })

      // Second pass: compute smooth spread offsets purely via GPU transform (zero reflow!)
      const growths = scales.map(sc => (sc - 1) * s.base)
      const totalGrowth = growths.reduce((acc, g) => acc + g, 0)
      let runningGrowth = 0

      s.items.forEach((item, index) => {
        const node = itemRefs.current[index]
        if (!node || item?.separator) return
        const state = entry(index)
        const g = growths[index]
        const spread = runningGrowth + g * 0.5 - totalGrowth * 0.5
        runningGrowth += g

        // Slight push away from the dock edge when growing
        const edgeLift = (scales[index] - 1) * s.base * 0.25 + state.hop
        const tx = s.side === 'left' ? edgeLift : s.side === 'right' ? -edgeLift : spread * 0.45
        const ty = s.vertical ? spread * 0.45 : s.side === 'bottom' ? -edgeLift : edgeLift

        const drawn = `${tx.toFixed(2)}_${ty.toFixed(2)}_${scales[index].toFixed(3)}`
        if (drawn === state.drawn) return
        state.drawn = drawn

        const tile = node.firstElementChild
        if (tile) {
          tile.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scales[index].toFixed(3)})`
        }
      })

      if (moving) raf = requestAnimationFrame(tick)
    }

    const wake = () => {
      if (raf || !alive) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }

    actionsRef.current = {
      hop: index => {
        if (reduce || !settingsRef.current.bounce) return
        const state = entry(index)
        if (state.hopping) return
        state.hopVel = 95
        state.hopping = true
        wake()
      },
      focus: index => {
        focused = index
        wake()
      },
    }

    const onMove = event => {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.inside = true
      wake()
    }
    const onLeave = () => {
      pointer.inside = false
      wake()
    }

    root.addEventListener('pointermove', onMove, { passive: true })
    root.addEventListener('pointerleave', onLeave)
    root.addEventListener('pointercancel', onLeave)

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerleave', onLeave)
      root.removeEventListener('pointercancel', onLeave)
      actionsRef.current = null
    }
  }, [])

  const tokens = {
    ...(THEMES[theme] ?? THEMES.light),
    '--dock-accent': accentColor,
    '--dock-badge': badgeColor,
    '--dock-base': `${base}px`,
    '--dock-thickness': `${thickness}px`,
    '--dock-gap': `${gap}px`,
    '--dock-pad': `${(thickness - base) / 2}px`,
    '--dock-round': Math.min(1, Math.max(0, roundness)),
    ...style,
  }

  return (
    <nav
      ref={rootRef}
      className={`dock dock--${side}${className ? ` ${className}` : ''}`}
      role="navigation"
      aria-label="Workspace navigation"
      style={tokens}
    >
      {items.map((item, index) =>
        item?.separator ? (
          <span key={`sep-${index}`} className="dock-separator" aria-hidden="true" />
        ) : (
          <button
            key={item.label || index}
            ref={node => {
              itemRefs.current[index] = node
            }}
            type="button"
            className={`dock-item${item.className ? ` ${item.className}` : ''}`}
            aria-label={item.label}
            aria-current={item.active ? 'page' : undefined}
            data-active={item.active ? 'true' : undefined}
            onClick={() => {
              actionsRef.current?.hop(index)
              item.onClick?.()
            }}
            onFocus={e => {
              if (e.currentTarget.matches(':focus-visible')) actionsRef.current?.focus(index)
            }}
            onBlur={() => actionsRef.current?.focus(-1)}
          >
            <span className="dock-tile">
              <span className="dock-face">{item.icon}</span>
              {showBadges && hasBadge(item.badge) ? (
                <span className="dock-badge">{item.badge === true ? null : item.badge}</span>
              ) : null}
            </span>
            {showIndicators && item.active ? <span className="dock-dot" aria-hidden="true" /> : null}
            {showLabels && item.label ? (
              <span className="dock-label" aria-hidden="true">
                {item.label}
              </span>
            ) : null}
          </button>
        )
      )}
    </nav>
  )
}
