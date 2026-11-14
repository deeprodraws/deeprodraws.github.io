'use client'

import { createElement, useEffect, useRef } from 'react'
import { renderCharcoalText, type CharcoalMode } from '@/lib/charcoal/text'

type Props = {
  /** The heading, already split into the lines it should be drawn on. */
  lines: string[]
  /** A different split for phones and narrow windows, where long lines would not fit. */
  narrowLines?: string[]
  /** Any CSS font-size, e.g. 'clamp(3rem, 12vw, 10rem)'. */
  size: string
  as?: 'h1' | 'h2' | 'h3' | 'p'
  /** 'charcoal' is black on paper, 'chalk' is white on dark paper. */
  mode?: CharcoalMode
  align?: 'left' | 'center'
  lineHeight?: number
  seed?: number
  className?: string
}

/** One block of lettering, painted onto a canvas whenever its size changes. */
function Lettering({ lines, size, mode, align, lineHeight, seed, className }: Required<Omit<Props, 'narrowLines' | 'as'>>) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const text = lines.join(' ')

  useEffect(() => {
    const box = boxRef.current
    const canvas = canvasRef.current
    if (!box || !canvas) return
    let cancelled = false
    let lastKey = ''

    const draw = async () => {
      // Hidden (for example the phone version on a desktop screen): nothing to paint yet.
      if (!box.offsetParent) return
      const style = getComputedStyle(box)
      const fontSize = parseFloat(style.fontSize)
      const fontFamily = style.fontFamily
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const key = `${fontSize}|${dpr}|${box.clientWidth}`
      if (key === lastKey) return
      lastKey = key
      try {
        await document.fonts.load(`${fontSize}px ${fontFamily}`)
      } catch {
        // Fall through and draw with whatever font is available.
      }
      if (cancelled) return
      const result = renderCharcoalText({ lines, fontFamily, fontSize, lineHeight, mode, dpr, seed, align })
      canvas.width = result.canvas.width
      canvas.height = result.canvas.height
      canvas.style.width = `${result.width}px`
      canvas.style.height = `${result.height}px`
      canvas.style.top = `${-result.pad}px`
      canvas.style.left = align === 'center' ? `${(box.clientWidth - result.width) / 2}px` : `${-result.pad}px`
      canvas.getContext('2d')!.drawImage(result.canvas, 0, 0)
    }

    draw()
    let timer: ReturnType<typeof setTimeout>
    const onResize = () => {
      clearTimeout(timer)
      timer = setTimeout(draw, 150)
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelled = true
      clearTimeout(timer)
      window.removeEventListener('resize', onResize)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, size, mode, align, lineHeight, seed])

  return (
    <span
      ref={boxRef}
      aria-hidden
      className={`relative font-serif ${className}`}
      // Bebas Neue capitals are about 0.7em tall; this reserves the right height before the canvas paints.
      style={{ fontSize: size, height: `${(lines.length - 1) * lineHeight + 0.72}em` }}
    >
      <canvas ref={canvasRef} className="absolute pointer-events-none" />
    </span>
  )
}

/**
 * A heading drawn in charcoal. The real text stays in the page for screen
 * readers and search engines; the visible lettering is painted on a canvas.
 */
export default function CharcoalText({
  lines,
  narrowLines,
  size,
  as = 'h2',
  mode = 'charcoal',
  align = 'left',
  lineHeight = 0.9,
  seed = 1,
  className = '',
}: Props) {
  const shared = { size, mode, align, lineHeight, seed }
  return createElement(
    as,
    { className },
    <span className="sr-only">{lines.join(' ')}</span>,
    narrowLines ? (
      <>
        <Lettering {...shared} lines={narrowLines} className="block md:hidden" />
        <Lettering {...shared} lines={lines} className="hidden md:block" />
      </>
    ) : (
      <Lettering {...shared} lines={lines} className="block" />
    ),
  )
}
