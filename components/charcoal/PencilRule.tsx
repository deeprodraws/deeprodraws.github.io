'use client'

import { useEffect, useRef } from 'react'
import { renderPencilRule } from '@/lib/charcoal/sketch'

/** A ruled dividing line that looks drawn by hand: pencil on paper, or chalk on dark paper. */
export default function PencilRule({ tone = 'paper', seed = 1, className = '' }: { tone?: 'paper' | 'dark'; seed?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let lastWidth = 0
    const draw = () => {
      const width = canvas.clientWidth
      if (!width || width === lastWidth) return
      lastWidth = width
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const rule = renderPencilRule(width, dpr, seed, tone === 'dark' ? '226, 221, 211' : '58, 54, 50')
      canvas.width = rule.width
      canvas.height = rule.height
      canvas.getContext('2d')!.drawImage(rule, 0, 0)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [tone, seed])

  return <canvas ref={ref} aria-hidden className={`block w-full h-4 ${className}`} />
}
