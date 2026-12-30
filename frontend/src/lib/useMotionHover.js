import { useEffect } from 'react'
import { animate, hover } from 'motion'

const SELECTOR = [
  '.btn:not(:disabled)',
  '.hold-button:not(:disabled)',
  '.docorg-theme-switch',
  '.docorg-interactive',
].join(', ')

function getHoverScale(element) {
  const { width } = element.getBoundingClientRect()
  if (width <= 52) return 1.12
  if (width <= 240) return 1.035
  return 1.012
}

export function useMotionHover() {
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) return undefined

    const cleanups = new Map()

    const bindElement = element => {
      if (cleanups.has(element) || element.closest('.dock')) return
      const stop = hover(element, el => {
        if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return undefined
        const targetScale = getHoverScale(el)
        animate(el, { scale: targetScale }, { duration: 0.18, ease: [0.22, 1, 0.36, 1] })
        return () => {
          animate(el, { scale: 1 }, { duration: 0.16, ease: [0.22, 1, 0.36, 1] })
        }
      })
      cleanups.set(element, stop)
    }

    const scan = () => {
      document.querySelectorAll(SELECTOR).forEach(bindElement)
      for (const [el, stop] of cleanups) {
        if (!el.isConnected) {
          stop()
          cleanups.delete(el)
        }
      }
    }

    scan()

    let queued = false
    const observer = new MutationObserver(() => {
      if (queued) return
      queued = true
      queueMicrotask(() => {
        queued = false
        scan()
      })
    })

    const root = document.getElementById('root') || document.body
    observer.observe(root, { childList: true, subtree: true })

    return () => {
      observer.disconnect()
      for (const stop of cleanups.values()) stop()
      cleanups.clear()
    }
  }, [])
}
