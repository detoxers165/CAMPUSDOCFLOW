/*
From Uiverse.io by satyamchaudharydev - https://uiverse.io/satyamchaudharydev/shy-earwig-18
MIT License, Copyright (c) satyamchaudharydev (satyam)

View Transitions reveal adapted from Magic UI AnimatedThemeToggler:
Credit to Nazam Kalsi, chishiyac, dikshantgulekar20-oss
*/
import { useCallback, useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { cn } from '../lib/utils'
import './ThemeToggler.css'

function polygonCollapsed(point, vertexCount) {
  const pairs = Array.from({ length: vertexCount }, () => point).join(', ')
  return `polygon(${pairs})`
}

function getThemeTransitionClipPaths(variant, cx, cy, maxRadius, viewportWidth, viewportHeight) {
  const toX = x => `${(x / viewportWidth) * 100}%`
  const toY = y => `${(y / viewportHeight) * 100}%`
  const point = (x, y) => `${toX(x)} ${toY(y)}`
  const toRadius = r => `${(r / (Math.hypot(viewportWidth, viewportHeight) / Math.SQRT2)) * 100}%`

  switch (variant) {
    case 'diamond': {
      const R = maxRadius * Math.SQRT2
      const end = [point(cx, cy - R), point(cx + R, cy), point(cx, cy + R), point(cx - R, cy)].join(', ')
      return [polygonCollapsed(point(cx, cy), 4), `polygon(${end})`]
    }
    case 'circle':
    default:
      return [`circle(0% at ${point(cx, cy)})`, `circle(${toRadius(maxRadius)} at ${point(cx, cy)})`]
  }
}

export default function ThemeToggler({
  theme = 'light',
  onThemeChange,
  duration = 420,
  variant = 'circle',
  fromCenter = false,
  className = '',
}) {
  const isDark = theme === 'dark'
  const labelRef = useRef(null)
  const isTransitioningRef = useRef(false)
  const activeAnimRef = useRef(null)

  const cancelAnim = useCallback(() => {
    activeAnimRef.current?.cancel()
    activeAnimRef.current = null
  }, [])

  useEffect(() => {
    return () => {
      cancelAnim()
      if (!isTransitioningRef.current) return
      isTransitioningRef.current = false
      const root = document.documentElement
      if (root.dataset.magicuiThemeVt !== 'active') return
      delete root.dataset.magicuiThemeVt
      root.style.removeProperty('--magicui-theme-toggle-vt-duration')
      root.style.removeProperty('--magicui-theme-vt-clip-from')
    }
  }, [cancelAnim])

  const handleToggle = useCallback(() => {
    const el = labelRef.current
    if (!el || isTransitioningRef.current || document.documentElement.dataset.magicuiThemeVt === 'active') return

    let applied = false
    const applyTheme = () => {
      if (applied) return
      applied = true
      const nextDark = !isDark
      document.documentElement.classList.toggle('dark', nextDark)
      onThemeChange?.(nextDark ? 'dark' : 'light')
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight

    if (
      prefersReducedMotion ||
      typeof document.startViewTransition !== 'function' ||
      viewportWidth <= 0 ||
      viewportHeight <= 0
    ) {
      applyTheme()
      return
    }

    let x
    let y
    if (fromCenter) {
      x = viewportWidth / 2
      y = viewportHeight / 2
    } else {
      const { top, left, width, height } = el.getBoundingClientRect()
      x = left + width / 2
      y = top + height / 2
    }

    const maxRadius = Math.hypot(Math.max(x, viewportWidth - x), Math.max(y, viewportHeight - y))
    const clipPath = getThemeTransitionClipPaths(variant, x, y, maxRadius, viewportWidth, viewportHeight)

    const root = document.documentElement
    root.dataset.magicuiThemeVt = 'active'
    root.style.setProperty('--magicui-theme-toggle-vt-duration', `${duration}ms`)
    root.style.setProperty('--magicui-theme-vt-clip-from', clipPath[0])

    const cleanup = () => {
      isTransitioningRef.current = false
      delete root.dataset.magicuiThemeVt
      root.style.removeProperty('--magicui-theme-toggle-vt-duration')
      root.style.removeProperty('--magicui-theme-vt-clip-from')
      cancelAnim()
    }

    isTransitioningRef.current = true
    let transition
    try {
      transition = document.startViewTransition(() => {
        flushSync(applyTheme)
      })
    } catch {
      cleanup()
      applyTheme()
      return
    }

    if (typeof transition?.finished?.finally === 'function') {
      transition.finished.finally(cleanup).catch(() => {})
    } else {
      cleanup()
    }

    const ready = transition?.ready
    if (ready && typeof ready.then === 'function') {
      ready
        .then(() => {
          if (!isTransitioningRef.current) return
          activeAnimRef.current = document.documentElement.animate(
            { clipPath },
            {
              duration,
              easing: 'ease-in-out',
              fill: 'forwards',
              pseudoElement: '::view-transition-new(root)',
            }
          )
        })
        .catch(() => {})
    }
  }, [cancelAnim, duration, fromCenter, isDark, onThemeChange, variant])

  return (
    <label
      ref={labelRef}
      className={cn('docorg-theme-switch', className)}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <input
        type="checkbox"
        checked={isDark}
        onChange={handleToggle}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      />
      <span className="docorg-theme-slider" />
    </label>
  )
}
