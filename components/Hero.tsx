'use client'

import { useEffect, useRef, type RefObject } from 'react'
import Sheet from './charcoal/Sheet'
import RoughButton from './charcoal/RoughButton'
import { useStage } from './charcoal/Stage'
import { renderCharcoalText } from '@/lib/charcoal/text'
import { renderSketchText } from '@/lib/charcoal/sketch'
import { paintPaperSheet } from '@/lib/charcoal/paper'
import { clamp01, hash2, smoothstep } from '@/lib/charcoal/noise'

// How many screens of scrolling it takes to draw the headline, before the sheet peels away.
const DRAW_SCREENS = 2

/**
 * The headline. The page starts with the letters lightly sketched in pencil,
 * and scrolling shades them in with charcoal along a hatching path. The tip of
 * that path is published to the stage so the 3D stick can sit exactly where the
 * mark is being made.
 */
function HeroHeading({ cueRef, fadeRef }: { cueRef: RefObject<HTMLDivElement>; fadeRef: RefObject<HTMLDivElement> }) {
  const { state, reduced } = useStage()
  const boxRef = useRef<HTMLSpanElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const box = boxRef.current
    const canvas = canvasRef.current
    if (!box || !canvas) return
    const ctx = canvas.getContext('2d')!
    const tmp = document.createElement('canvas')
    const tctx = tmp.getContext('2d')!
    const pencil = document.createElement('canvas')
    const pctx = pencil.getContext('2d')!

    let cancelled = false
    let lastKey = ''
    let lastP = -1
    let lastHp = -1
    let built: null | {
      charcoal: HTMLCanvasElement
      sketch: HTMLCanvasElement
      dpr: number
      xs: number[]
      ys: number[]
      cum: number[]
      total: number
      lineWidth: number
    } = null

    const build = async () => {
      const style = getComputedStyle(box)
      const fontSize = parseFloat(style.fontSize)
      const fontFamily = style.fontFamily
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const key = `${fontSize}|${dpr}`
      if (key === lastKey) return
      lastKey = key
      try {
        await document.fonts.load(`${fontSize}px ${fontFamily}`)
      } catch {
        // Draw with the fallback font.
      }
      if (cancelled) return
      const charcoal = renderCharcoalText({ lines: ["I'M DEEPRO"], fontFamily, fontSize, dpr, seed: 2 })
      const sketch = renderSketchText({ lines: ["I'M DEEPRO"], fontFamily, fontSize, dpr, seed: 2 })

      canvas.width = tmp.width = pencil.width = charcoal.canvas.width
      canvas.height = tmp.height = pencil.height = charcoal.canvas.height
      canvas.style.width = `${charcoal.width}px`
      canvas.style.height = `${charcoal.height}px`
      canvas.style.left = canvas.style.top = `${-charcoal.pad}px`

      // The hatching path: slanted strokes zig-zagging left to right across the
      // letters, close enough together that they fill them completely.
      const pad = charcoal.pad * dpr
      const tw = charcoal.textWidth * dpr
      const th = charcoal.textHeight * dpr
      const step = th * 0.34
      const slant = th * 0.42
      const lineWidth = step * 1.14
      const xs: number[] = []
      const ys: number[] = []
      let k = 0
      for (let x = pad - slant - step * 0.3; x < pad + tw + step; x += step, k++) {
        xs.push(x + (hash2(k, 1, 3) - 0.5) * step * 0.18)
        ys.push(pad + th + lineWidth * (0.1 + hash2(k, 2, 3) * 0.25))
        xs.push(x + slant + (hash2(k, 3, 3) - 0.5) * step * 0.18)
        ys.push(pad - lineWidth * (0.1 + hash2(k, 4, 3) * 0.25))
      }
      const cum = [0]
      for (let i = 1; i < xs.length; i++) cum.push(cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]))
      built = { charcoal: charcoal.canvas, sketch: sketch.canvas, dpr, xs, ys, cum, total: cum[cum.length - 1], lineWidth }
      lastP = -1
      state.current.sheetVersion++
    }

    const pointAt = (len: number) => {
      const b = built!
      let i = 1
      while (i < b.cum.length - 1 && b.cum[i] < len) i++
      const seg = b.cum[i] - b.cum[i - 1] || 1
      const t = clamp01((len - b.cum[i - 1]) / seg)
      return { x: b.xs[i - 1] + (b.xs[i] - b.xs[i - 1]) * t, y: b.ys[i - 1] + (b.ys[i] - b.ys[i - 1]) * t, i }
    }

    // How much of the pencil sketch is left showing once charcoal has gone over it.
    const SKETCH_LEFT = 0.4

    const draw = (p: number) => {
      const b = built!
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      if (p >= 0.999) {
        ctx.globalAlpha = SKETCH_LEFT
        ctx.drawImage(b.sketch, 0, 0)
        ctx.globalAlpha = 1
        ctx.drawImage(b.charcoal, 0, 0)
        return
      }
      if (p <= 0) {
        ctx.drawImage(b.sketch, 0, 0)
        return
      }
      const end = pointAt(p * b.total)
      const hatch = (c: CanvasRenderingContext2D) => {
        c.lineWidth = b.lineWidth
        c.lineCap = 'round'
        c.lineJoin = 'round'
        c.beginPath()
        c.moveTo(b.xs[0], b.ys[0])
        for (let i = 1; i < end.i; i++) c.lineTo(b.xs[i], b.ys[i])
        c.lineTo(end.x, end.y)
        c.stroke()
      }
      // The pencil sketch, rubbed fainter wherever the hatching has passed over it.
      pctx.globalCompositeOperation = 'source-over'
      pctx.globalAlpha = 1
      pctx.clearRect(0, 0, pencil.width, pencil.height)
      pctx.drawImage(b.sketch, 0, 0)
      pctx.globalCompositeOperation = 'destination-out'
      pctx.globalAlpha = 1 - SKETCH_LEFT
      hatch(pctx)
      ctx.drawImage(pencil, 0, 0)
      // The charcoal lettering, kept only where the hatching has passed.
      tctx.globalCompositeOperation = 'source-over'
      tctx.clearRect(0, 0, tmp.width, tmp.height)
      hatch(tctx)
      tctx.globalCompositeOperation = 'source-in'
      tctx.drawImage(b.charcoal, 0, 0)
      ctx.drawImage(tmp, 0, 0)
    }

    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      // The stage works out how far through the hero the visitor has scrolled.
      const hp = reduced ? 1 : state.current.heroP
      const p = reduced ? 1 : clamp01((hp - 0.2) / 0.6)
      state.current.drawP = p
      if (hp !== lastHp) {
        lastHp = hp
        if (cueRef.current) cueRef.current.style.opacity = String(clamp01(1 - hp * 14))
        // With the drawing finished, the words and buttons fade so the sheet is clear to turn.
        const fade = fadeRef.current
        if (fade) {
          const gone = reduced ? 0 : smoothstep(0.84, 0.96, hp)
          fade.style.opacity = String(1 - gone)
          fade.style.pointerEvents = gone > 0.5 ? 'none' : ''
        }
      }
      if (!built) {
        state.current.headingDone = false
        return
      }
      const tip = pointAt(p * built.total)
      const cr = canvas.getBoundingClientRect()
      state.current.tipX = cr.left + tip.x / built.dpr
      state.current.tipY = cr.top + tip.y / built.dpr
      if (p !== lastP) {
        draw(p)
        lastP = p
      }
      state.current.headingDone = p >= 0.999
    }

    build()
    raf = requestAnimationFrame(frame)
    let timer: ReturnType<typeof setTimeout>
    const onResize = () => {
      clearTimeout(timer)
      timer = setTimeout(build, 150)
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      window.removeEventListener('resize', onResize)
    }
  }, [state, cueRef, fadeRef, reduced])

  return (
    <h1>
      <span className="sr-only">I&apos;m Deepro</span>
      <span ref={boxRef} aria-hidden className="relative block font-serif" style={{ fontSize: 'clamp(4.5rem, 21.5vw, 24rem)', height: '0.72em' }}>
        <canvas ref={canvasRef} data-hero-heading className="absolute pointer-events-none" />
      </span>
    </h1>
  )
}

/** The first sheet: the headline is drawn in as the visitor scrolls, then the sheet peels away. */
export default function Hero() {
  const { state, reduced } = useStage()
  const paperRef = useRef<HTMLCanvasElement>(null)
  const cueRef = useRef<HTMLDivElement>(null)
  const fadeRef = useRef<HTMLDivElement>(null)

  // Paint the sheet: paper, grain and lamp light.
  useEffect(() => {
    const canvas = paperRef.current
    if (!canvas) return
    let last = ''
    const paint = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      const key = `${width}|${height}|${pixelRatio}`
      if (!width || !height || key === last) return
      last = key
      paintPaperSheet(canvas, width, height, pixelRatio, reduced)
      state.current.sheetVersion++
    }
    paint()
    let timer: ReturnType<typeof setTimeout>
    const onResize = () => {
      clearTimeout(timer)
      timer = setTimeout(paint, 150)
    }
    window.addEventListener('resize', onResize)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', onResize)
    }
  }, [state, reduced])

  return (
    <Sheet index={0} hold={DRAW_SCREENS} snapshot>
      <canvas ref={paperRef} data-sheet-bg aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" />

      <div className="relative h-[100svh] flex flex-col">
        {/* Room for the header, which floats above the sheet. */}
        <div className="h-[4.5rem] shrink-0" />

        <div className="relative flex-1 flex flex-col justify-center px-6 md:px-12 pb-20">
          <div className="relative">
            <HeroHeading cueRef={cueRef} fadeRef={fadeRef} />
            {/* Where the charcoal stick lies before it draws: just above the headline. */}
            <div data-anchor="stick-rest" data-angle="14" data-angle-end="-12" className="absolute left-[58%] md:left-[74%] bottom-[calc(100%+4rem)] md:bottom-[calc(100%+5rem)] w-px h-px" />
          </div>

          <div ref={fadeRef} className="mt-8 md:mt-12 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
            <p className="font-sans text-sm md:text-base max-w-xs leading-relaxed text-ink/75">
              I draw charcoal portraits drawn by hand.
              <br />
              Nothing digital. Nothing filtered.
            </p>
            <div className="flex flex-wrap gap-4">
              <RoughButton href="#commission" variant="ink" cursor="Contact">
                Work With Me
              </RoughButton>
              <RoughButton href="#gallery" variant="outline" cursor="Explore">
                See the Work
              </RoughButton>
            </div>
          </div>
        </div>

        <div ref={cueRef} className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          <span className="font-sans text-[9px] tracking-[0.5em] uppercase text-ink/60">Scroll to draw</span>
          <span className="block w-px h-8" style={{ background: 'linear-gradient(to bottom, rgba(23,21,19,0.6), transparent)' }} />
        </div>
      </div>
    </Sheet>
  )
}
