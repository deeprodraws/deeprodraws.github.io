'use client'

import dynamic from 'next/dynamic'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { creaseAt, peelClip } from '@/lib/charcoal/peel'
import { clamp01 } from '@/lib/charcoal/noise'
import { initialSceneState, type SceneState, type Tone } from './stage-state'

// WebGL is browser-only, so the 3D layer is never part of the static HTML.
const CharcoalScene = dynamic(() => import('./CharcoalScene'), { ssr: false })

/** One sheet of paper in the stack, as the stage sees it. */
export type SheetEntry = {
  index: number
  tone: Tone
  /** The tall box the sheet travels in. */
  track: HTMLElement
  /** The sheet itself. */
  sheet: HTMLElement
  /** Scroll distance during which the sheet stays put before it peels (the hero uses this to draw its headline). */
  holdSpace: HTMLElement | null
  /** Scroll distance over which the sheet peels away. Missing on the last sheet, which never peels. */
  peelSpace: HTMLElement | null
  snapshot: boolean
}

type StageApi = {
  state: MutableRefObject<SceneState>
  /** True when the visitor has asked their device to reduce motion. */
  reduced: boolean
  register: (entry: SheetEntry) => () => void
}

const StageContext = createContext<StageApi | null>(null)

export function useStage(): StageApi {
  const stage = useContext(StageContext)
  if (!stage) throw new Error('This component must be inside <CharcoalStage>.')
  return stage
}

/**
 * Wraps a page in the charcoal look. It provides:
 *   - the rough-edge filters that buttons and lettering use
 *   - the 3D layer (charcoal stick, broken pieces, curling paper)
 *   - the page-peel transition: each <Sheet> inside is one sheet in a stack, and
 *     scrolling to the end of a sheet peels it away to show the one beneath
 */
export default function CharcoalStage({ children, scene = true }: { children: ReactNode; scene?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const state = useRef<SceneState>(initialSceneState())
  const entries = useRef<SheetEntry[]>([])
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const register = useCallback((entry: SheetEntry) => {
    entries.current = [...entries.current, entry].sort((a, b) => a.index - b.index)
    return () => {
      entries.current = entries.current.filter((e) => e !== entry)
      state.current.uncovered.delete(entry.sheet)
      state.current.peeled.delete(entry.sheet)
    }
  }, [])

  // Every frame: work out how far each sheet has been peeled, hide the peeled part of
  // the page, and tell the 3D scene which sheet to draw curling.
  useEffect(() => {
    const applied = new WeakMap<HTMLElement, string>()
    const apply = (el: HTMLElement, clip: string, hidden: boolean) => {
      const key = hidden ? 'hidden' : clip
      if (applied.get(el) === key) return
      applied.set(el, key)
      el.style.clipPath = hidden ? '' : clip
      el.style.visibility = hidden ? 'hidden' : ''
    }
    let lastTone = ''
    let lastMeasured = ''
    let quietFrames = 0
    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const s = state.current
      const vw = document.documentElement.clientWidth
      const vh = window.innerHeight
      // Measuring every sheet is only worth doing when the page has scrolled or changed size.
      // (It is still done a couple of times a second, in case the layout shifted, for example
      // when a picture finishes loading.)
      const measured = `${window.scrollY}|${vw}|${vh}|${entries.current.length}`
      if (measured === lastMeasured && ++quietFrames < 30) return
      lastMeasured = measured
      quietFrames = 0
      let above = 1 // how far the sheet above the current one has been peeled
      let peeling: SheetEntry | null = null
      let peelingP = 0
      let headerTone: Tone | null = null
      for (const entry of entries.current) {
        const track = entry.track.getBoundingClientRect()
        const sheet = entry.sheet.getBoundingClientRect()
        // The sheet is held in place while its track scrolls past underneath it.
        const held = sheet.top - track.top
        const holdPx = entry.holdSpace ? entry.holdSpace.offsetHeight : 0
        const peelPx = entry.peelSpace ? entry.peelSpace.offsetHeight : 0
        const p = reduced || peelPx < 1 ? 0 : clamp01((held - holdPx) / peelPx)
        if (entry.holdSpace) s.heroP = reduced || holdPx < 1 ? 1 : clamp01(held / holdPx)
        s.uncovered.set(entry.sheet, above)
        s.peeled.set(entry.sheet, p)
        above = reduced ? 1 : p

        if (p <= 0) apply(entry.sheet, '', false)
        else if (p >= 1) apply(entry.sheet, '', true)
        else {
          apply(entry.sheet, peelClip(creaseAt(p, vw, vh), vw, vh, sheet), false)
          peeling = entry
          peelingP = p
        }
        // The header takes its colour from whichever sheet is showing behind it.
        if (!headerTone && p < 0.8 && sheet.bottom > 40) headerTone = entry.tone
      }
      s.peel.active = peeling !== null
      if (peeling) {
        s.peel.p = peelingP
        s.peel.tone = peeling.tone
        s.peel.snapshot = peeling.snapshot
      }
      if (headerTone && headerTone !== lastTone && rootRef.current) {
        lastTone = headerTone
        rootRef.current.dataset.tone = headerTone
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      for (const entry of entries.current) {
        entry.sheet.style.clipPath = ''
        entry.sheet.style.visibility = ''
      }
    }
  }, [reduced])

  const api = useMemo(() => ({ state, reduced, register }), [reduced, register])

  return (
    <StageContext.Provider value={api}>
      <div ref={rootRef} className="charcoal-stage relative" data-tone="paper">
        <svg width="0" height="0" className="absolute" aria-hidden>
          {/* Roughens an element's outline and knocks paper-grain specks out of it. */}
          <filter id="charcoal-edge" x="-6%" y="-25%" width="112%" height="150%">
            <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="2" result="warp" />
            <feDisplacementMap in="SourceGraphic" in2="warp" scale="7" xChannelSelector="R" yChannelSelector="G" result="rough" />
            <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="9" result="grain" />
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -6 0 0 0 4.9" result="tooth" />
            <feComposite in="rough" in2="tooth" operator="in" />
          </filter>
          {/* The same, but the specks jump to a new arrangement in steps, like hand-drawn animation. Only used while a button is hovered. */}
          <filter id="charcoal-fill" x="-6%" y="-25%" width="112%" height="150%">
            <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="2" result="warp" />
            <feDisplacementMap in="SourceGraphic" in2="warp" scale="7" xChannelSelector="R" yChannelSelector="G" result="rough" />
            <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="9" result="grain">
              {!reduced && <animate attributeName="seed" values="9;31;52;77;18;64" dur="0.84s" calcMode="discrete" repeatCount="indefinite" />}
            </feTurbulence>
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -6 0 0 0 4.9" result="tooth" />
            <feComposite in="rough" in2="tooth" operator="in" />
          </filter>
          {/* For medium-sized lettering: the letters keep their true shapes, and only pick up grit.
              Paper-grain specks are knocked out of them, and the same grain nibbles at their edges
              by a pixel or so, the way charcoal catches on the tooth of the paper. Nothing is bent. */}
          <filter id="charcoal-type" x="-2%" y="-6%" width="104%" height="112%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="14" result="grain" />
            <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.5" xChannelSelector="R" yChannelSelector="G" result="rough" />
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -7 0 0 0 5.3" result="tooth" />
            <feComposite in="rough" in2="tooth" operator="in" />
          </filter>
        </svg>

        {scene && <CharcoalScene state={state} reduced={reduced} />}
        {children}
      </div>
    </StageContext.Provider>
  )
}
