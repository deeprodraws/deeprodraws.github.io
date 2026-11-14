'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { useStage } from './Stage'
import type { Tone } from './stage-state'

type Props = {
  /** Position in the stack: 0 is the top sheet, 1 the one beneath it, and so on. */
  index: number
  /** 'paper' for light drawing paper, 'dark' for black paper with chalk-white lettering. */
  tone?: Tone
  /** Lets links like "#gallery" jump to this sheet. */
  id?: string
  /** Extra screens of scrolling during which the sheet stays put before it peels. The hero uses this to draw its headline. */
  hold?: number
  /** The last sheet in the stack never peels away. */
  last?: boolean
  /** Copy the sheet's drawn side onto the curling paper (hero only). */
  snapshot?: boolean
  className?: string
  children: ReactNode
}

/**
 * One sheet of paper in the stack. The visitor scrolls down through it as
 * normal; when they reach its end it stays put and peels away, showing the next
 * sheet, which has been lying underneath the whole time.
 *
 * How the layout works (see the ".sheet" rules in globals.css):
 *   - the "track" is taller than the sheet by the scroll distance the peel takes,
 *     and the sheet sticks to the screen while the rest of the track scrolls by
 *   - each wrapper is pulled up underneath the one before it, and sticks to the
 *     top of the screen while that one is peeled off it
 */
export default function Sheet({ index, tone = 'paper', id, hold = 0, last = false, snapshot = false, className = '', children }: Props) {
  const stage = useStage()
  const trackRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLElement>(null)
  const holdRef = useRef<HTMLDivElement>(null)
  const peelRef = useRef<HTMLDivElement>(null)

  // A sheet taller than the screen has to stick by its bottom edge, and CSS needs its height for that.
  useEffect(() => {
    const sheet = sheetRef.current
    if (!sheet) return
    const measure = () => sheet.style.setProperty('--sheet-h', `${sheet.offsetHeight}px`)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(sheet)
    return () => observer.disconnect()
  }, [])

  const { register } = stage
  useEffect(() => {
    if (!trackRef.current || !sheetRef.current) return
    return register({
      index,
      tone,
      track: trackRef.current,
      sheet: sheetRef.current,
      holdSpace: holdRef.current,
      peelSpace: peelRef.current,
      snapshot,
    })
  }, [register, index, tone, snapshot, hold, last])

  return (
    <div className={`sheet-wrap ${index === 0 ? 'sheet-first' : ''}`} style={{ zIndex: 20 - index }}>
      {id && <div id={id} aria-hidden className="sheet-anchor" />}
      <div ref={trackRef} className="sheet-track">
        <section ref={sheetRef} data-sheet className={`sheet tone-${tone} ${className}`}>
          {children}
        </section>
        {!last && hold > 0 && <div ref={holdRef} aria-hidden className="sheet-space" style={{ height: `calc(${hold} * var(--screen))` }} />}
        {!last && <div ref={peelRef} aria-hidden className="sheet-space sheet-peel-space" />}
      </div>
      {/* The stretch of scrolling during which the sheet above is peeled off this one. */}
      {index > 0 && <div aria-hidden className="sheet-space sheet-peel-space" />}
    </div>
  )
}
