import { useEffect, useRef, useState } from 'react'

export default function CountNumber({ value }) {
  const [display, setDisplay] = useState(value)
  const prevRef = useRef(value)

  useEffect(() => {
    const startVal = prevRef.current
    if (startVal === value) return undefined
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      prevRef.current = value
      setDisplay(value)
      return undefined
    }
    const start = performance.now()
    const duration = 260
    let raf = 0
    const step = now => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const current = Math.round(startVal + (value - startVal) * eased)
      setDisplay(current)
      if (t < 1) {
        raf = requestAnimationFrame(step)
      } else {
        prevRef.current = value
      }
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])

  return <span className="tabular-nums">{display.toLocaleString('en-US')}</span>
}
