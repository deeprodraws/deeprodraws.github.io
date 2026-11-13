'use client'

import { motion, useScroll, useTransform, useMotionValue, useSpring } from 'framer-motion'
import { useEffect, useRef } from 'react'
import HeroVideo from './HeroVideo'

export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null)

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  })

  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '18%'])
  const overlayOpacity = useTransform(scrollYProgress, [0, 1], [0.4, 0.75])
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', '30%'])
  const contentOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0])

  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)
  const parallaxX = useSpring(mouseX, { stiffness: 40, damping: 20, mass: 0.5 })
  const parallaxY = useSpring(mouseY, { stiffness: 40, damping: 20, mass: 0.5 })

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouseX.set((e.clientX / window.innerWidth - 0.5) * -24)
      mouseY.set((e.clientY / window.innerHeight - 0.5) * -24)
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => window.removeEventListener('mousemove', onMove)
  }, [mouseX, mouseY])

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative min-h-svh flex flex-col overflow-hidden"
    >
      {/* Full-bleed background video — scroll parallax + cursor parallax.
          Scaled up slightly so the cursor drift never shows an edge. */}
      <motion.div className="absolute inset-0 pointer-events-none" style={{ y: imageY }}>
        <motion.div className="absolute inset-0 scale-105" style={{ x: parallaxX, y: parallaxY }}>
          <HeroVideo />
        </motion.div>
      </motion.div>
      {/* Dark overlay: an even darkening that deepens slightly on scroll, plus extra
          shade toward the bottom where the smaller text and buttons sit. */}
      <motion.div
        className="absolute inset-0 bg-black pointer-events-none"
        aria-hidden
        style={{ opacity: overlayOpacity }}
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent pointer-events-none"
        aria-hidden
      />

      <motion.div
        style={{ y: contentY, opacity: contentOpacity }}
        className="relative flex flex-col justify-center flex-1 px-6 md:px-12 pt-24 pb-20"
      >
        <div className="overflow-hidden">
          <h1 className="font-serif text-[clamp(5rem,18vw,16rem)] leading-[0.85] text-white flex flex-wrap">
            {["I'M", 'DEEPRO'].map((word, i) => (
              <motion.span
                key={word}
                initial={{ y: 140, opacity: 0, filter: 'blur(16px)' }}
                animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
                transition={{ duration: 0.85, delay: 0.15 + i * 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="inline-block mr-[0.25em] last:mr-0"
              >
                {word}
              </motion.span>
            ))}
          </h1>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="mt-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6"
        >
          <p className="font-sans text-sm text-white/70 max-w-xs leading-relaxed">
            I draw charcoal portraits drawn by hand.
            <br />
            Nothing digital. Nothing filtered.
          </p>

          <div className="flex flex-wrap gap-3">
            <a
              href="#commission"
              data-cursor="Contact"
              className="font-sans text-[11px] tracking-[0.28em] uppercase px-7 py-3.5 bg-white text-black hover:bg-white/80 transition-colors duration-200 font-semibold min-h-[44px] flex items-center"
            >
              Work With Me
            </a>
            <a
              href="#gallery"
              data-cursor="Explore"
              className="font-sans text-[11px] tracking-[0.28em] uppercase px-7 py-3.5 border border-white/30 text-white/70 hover:border-white hover:text-white transition-colors duration-200 min-h-[44px] flex items-center"
            >
              See the Work
            </a>
          </div>
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 1.1 }}
        className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
      >
        <span className="font-sans text-[8px] tracking-[0.5em] uppercase text-white/60">Scroll</span>
        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          className="w-px h-8 bg-gradient-to-b from-white/60 to-transparent"
        />
      </motion.div>
    </section>
  )
}
