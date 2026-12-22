'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import CharcoalText from './charcoal/CharcoalText'
import Frame from './charcoal/Frame'
import Portal from './charcoal/Portal'
import { artworkAlt } from '@/data/artworkAlt'

// `shape` is height divided by width, used to keep the three columns about the same length.
const artworks = [
  { id: 1,  title: 'The Godfather',                     year: '2025', file: 'the_godfather.jpeg',         shape: 6 / 5 },
  { id: 2,  title: 'Crown of Thorns',                   year: '2025', file: 'jesus_crown.jpeg',           shape: 7 / 5 },
  { id: 3,  title: 'Bowed',                             year: '2026', file: 'jesus_down.jpeg',            shape: 5 / 4 },
  { id: 4,  title: 'Portrait Study',                    year: '2025', file: 'portrait_study.jpeg',        shape: 4 / 3 },
  { id: 5,  title: 'Looking Up',                        year: '2026', file: 'looking_up.jpeg',            shape: 4 / 3 },
  { id: 6,  title: 'Eagle',                             year: '2025', file: 'eagle.jpeg',                 shape: 6 / 5 },
  { id: 7,  title: 'Where the Forest Holds its Breath', year: '2026', file: 'puma.jpeg',                  shape: 5 / 4 },
  { id: 8,  title: 'Above the Rim',                     year: '2026', file: 'basketball.jpeg',            shape: 4 / 3 },
  { id: 9,  title: 'Curled',                            year: '2025', file: 'cat_in_a_basket.jpeg',       shape: 5 / 4 },
  { id: 10, title: 'Food on my Mind',                   year: '2025', file: 'lying_dog.jpeg',             shape: 3 / 4 },
  { id: 11, title: 'Teddy',                             year: '2026', file: 'cavapoo.jpeg',               shape: 5 / 4 },
  { id: 12, title: 'What Awaits You Here',              year: '2025', file: 'foggy_hills_landscape.jpeg', shape: 3 / 4 },
  { id: 13, title: 'Snowy Peaks',                       year: '2026', file: 'large_mountain.jpeg',        shape: 3 / 4 },
  { id: 14, title: 'Mountain Landscape',                year: '2025', file: 'mountain_landscape.jpeg',    shape: 4 / 3 },
  { id: 15, title: 'The Overlook',                      year: '2026', file: 'cliff_overlook.jpeg',        shape: 3 / 4 },
]

type Artwork = (typeof artworks)[number]

// Hang the drawings in three columns, always adding the next one to the shortest column so far.
const columns: { artwork: Artwork; index: number }[][] = [[], [], []]
{
  const lengths = [0, 0, 0]
  artworks.forEach((artwork, index) => {
    const shortest = lengths.indexOf(Math.min(...lengths))
    columns[shortest].push({ artwork, index })
    lengths[shortest] += artwork.shape + 0.45
  })
}

// On the wall each drawing is a small copy (public/images/wall). The full-size original is only
// loaded when a drawing is opened full screen.
const wallImage = (artwork: Artwork) => `/images/wall/${artwork.file.replace(/\.jpeg$/, '.webp')}`

// Nothing on a real wall hangs perfectly straight.
const tilt = (id: number) => ((id * 37) % 7) * 0.28 - 0.84

function Caption({ artwork }: { artwork: Artwork }) {
  return (
    <span className="pt-4 flex justify-between gap-4 font-sans text-[10px] tracking-[0.25em] uppercase text-ink/70">
      <span>{artwork.title}</span>
      <span className="shrink-0">{artwork.year}</span>
    </span>
  )
}

function Lightbox({ index, onClose, onPrev, onNext }: { index: number; onClose: () => void; onPrev: () => void; onNext: () => void }) {
  const artwork = artworks[index]
  const arrowCls =
    'absolute top-1/2 -translate-y-1/2 w-12 h-12 rounded-full flex items-center justify-center bg-coal/70 border border-chalk/40 text-chalk hover:bg-chalk hover:text-coal transition-colors'
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={artwork.title}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-[150] bg-coal/[0.97] text-chalk flex items-center justify-center p-4 md:p-10"
      onClick={onClose}
    >
      <button
        onClick={onClose}
        className="absolute top-4 right-4 w-11 h-11 rounded-full flex items-center justify-center bg-chalk/10 border border-chalk/40 hover:bg-chalk hover:text-coal transition-colors"
        aria-label="Close"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
        </svg>
      </button>
      {index > 0 && (
        <button onClick={(e) => { e.stopPropagation(); onPrev() }} className={`${arrowCls} left-3 md:left-8`} aria-label="Previous">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
      {index < artworks.length - 1 && (
        <button onClick={(e) => { e.stopPropagation(); onNext() }} className={`${arrowCls} right-3 md:right-8`} aria-label="Next">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
      <motion.div
        key={index}
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center max-w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <img src={`/images/${artwork.file}`} alt={artworkAlt[artwork.file] ?? artwork.title} className="block max-w-full max-h-[78vh] w-auto h-auto" />
        <div className="mt-4 w-full flex items-start justify-between gap-6">
          <div>
            <p className="font-sans text-lg font-semibold">{artwork.title}</p>
            <p className="font-sans text-xs text-chalk/50 mt-0.5">{artwork.year}</p>
          </div>
          <p className="font-sans text-xs text-chalk/40 shrink-0 mt-1 tabular-nums">
            {index + 1} / {artworks.length}
          </p>
        </div>
      </motion.div>
    </motion.div>
  )
}

/** On phones the drawings hang in a row you swipe sideways through. */
function SwipeRow({ onOpen }: { onOpen: (i: number) => void }) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const total = artworks.length
  const GAP = 28

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onScroll = () => {
      const firstCard = el.children[0] as HTMLElement
      if (!firstCard) return
      setActiveIndex(Math.min(Math.round(el.scrollLeft / (firstCard.offsetWidth + GAP)), total - 1))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [total])

  const scrollToIndex = (i: number) => {
    const el = scrollRef.current
    if (!el) return
    const firstCard = el.children[0] as HTMLElement
    el.scrollTo({ left: i * ((firstCard?.offsetWidth ?? 0) + GAP), behavior: 'smooth' })
  }

  return (
    <div>
      <div
        ref={scrollRef}
        className="flex items-center overflow-x-auto snap-x snap-mandatory gap-7 px-6 scroll-pl-6 pt-4 pb-12 [&::-webkit-scrollbar]:hidden"
        style={{ scrollbarWidth: 'none' }}
      >
        {artworks.map((artwork, i) => (
          <button
            key={artwork.id}
            onClick={() => onOpen(i)}
            // snap-always: prevents a fast swipe from jumping past more than one drawing
            className="flex-none w-[76vw] snap-start snap-always text-left"
            aria-label={`Open ${artwork.title}`}
          >
            <Frame src={wallImage(artwork)} alt={artworkAlt[artwork.file] ?? artwork.title} ratio={1 / artwork.shape} rotate={tilt(artwork.id) * 0.6} />
            <Caption artwork={artwork} />
          </button>
        ))}
      </div>

      <div className="flex justify-center items-center gap-[5px] -mt-4">
        {artworks.map((artwork, i) => (
          <button
            key={artwork.id}
            onClick={() => scrollToIndex(i)}
            aria-label={`Go to drawing ${i + 1}`}
            className={`rounded-full transition-all duration-300 ${i === activeIndex ? 'w-[14px] h-[3px] bg-ink' : 'w-[3px] h-[3px] bg-ink/30'}`}
          />
        ))}
      </div>
    </div>
  )
}

/** The gallery wall: every drawing in a black frame. Clicking one opens it full screen. */
export default function Gallery() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (lightboxIndex === null) return
      if (e.key === 'Escape') setLightboxIndex(null)
      if (e.key === 'ArrowLeft' && lightboxIndex > 0) setLightboxIndex(lightboxIndex - 1)
      if (e.key === 'ArrowRight' && lightboxIndex < artworks.length - 1) setLightboxIndex(lightboxIndex + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxIndex])

  useEffect(() => {
    document.body.style.overflow = lightboxIndex !== null ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [lightboxIndex])

  return (
    <div className="relative pt-28 md:pt-36 pb-24 md:pb-36">
      <div className="relative max-w-7xl mx-auto px-6 md:px-12">
        <p className="font-sans text-[10px] tracking-[0.4em] uppercase text-ink/60 mb-5">Gallery</p>
        <CharcoalText lines={['MY WORK']} size="clamp(4.5rem, 16vw, 14rem)" seed={7} />
        <p className="font-sans text-sm md:text-base max-w-md leading-relaxed mt-8 text-ink/75">Portraits, animals and landscapes. Every mark made by hand.</p>

        {/* Where broken pieces of charcoal land once this sheet is uncovered. */}
        <div data-chunk="0" data-angle="34" className="absolute right-[7%] top-[5rem] md:top-[8rem] w-px h-px" />
      </div>
      <div data-chunk="2" data-angle="-32" className="hidden md:block absolute left-[15%] bottom-[10rem] w-px h-px" />

      {/* Phones: one row to swipe through */}
      <div className="md:hidden mt-10">
        <SwipeRow onOpen={setLightboxIndex} />
      </div>

      {/* Larger screens: three columns */}
      <div className="hidden md:grid grid-cols-3 gap-x-10 lg:gap-x-16 items-start max-w-7xl mx-auto px-12 mt-20">
        {columns.map((column, c) => (
          <div key={c} className="flex flex-col gap-y-16 lg:gap-y-20" style={{ marginTop: `${[0, 4.5, 1.75][c]}rem` }}>
            {column.map(({ artwork, index }) => (
              <button
                key={artwork.id}
                onClick={() => setLightboxIndex(index)}
                data-cursor="View"
                aria-label={`Open ${artwork.title}`}
                className="group block w-full text-left"
              >
                <div className="transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5">
                  <Frame src={wallImage(artwork)} alt={artworkAlt[artwork.file] ?? artwork.title} ratio={1 / artwork.shape} rotate={tilt(artwork.id)} />
                </div>
                <Caption artwork={artwork} />
              </button>
            ))}
          </div>
        ))}
      </div>

      <Portal>
        <AnimatePresence>
          {lightboxIndex !== null && (
            <Lightbox
              index={lightboxIndex}
              onClose={() => setLightboxIndex(null)}
              onPrev={() => setLightboxIndex((i) => (i !== null ? i - 1 : i))}
              onNext={() => setLightboxIndex((i) => (i !== null ? i + 1 : i))}
            />
          )}
        </AnimatePresence>
      </Portal>
    </div>
  )
}
