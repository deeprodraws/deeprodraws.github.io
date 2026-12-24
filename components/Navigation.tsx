'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'

const navLinks = [
  { label: 'Gallery', href: '#gallery' },
  { label: 'About', href: '#about' },
  { label: 'Awards', href: '#achievements' },
  { label: 'Pet Portraits', href: '/pet-portraits/' },
  { label: 'Prints', href: '/prints/' },
]

/**
 * The header floats above every sheet. It has no background of its own: its
 * lettering switches between ink and chalk to suit the sheet behind it (the
 * stage sets --header-color). It slides away while scrolling down, so it never
 * sits on top of what you are reading, and comes back on the way up.
 */
export default function Navigation() {
  const pathname = usePathname()
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  // On subpages, resolve anchor links back to the homepage
  const resolveHref = (href: string) => (href.startsWith('#') && pathname !== '/' ? `/${href}` : href)

  useEffect(() => {
    let lastY = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 120)
      if (Math.abs(y - lastY) < 6) return
      setHidden(y > lastY && y > 120)
      lastY = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  const linkCls = 'font-sans text-[10px] tracking-[0.3em] uppercase opacity-70 hover:opacity-100 transition-opacity duration-200'

  return (
    <>
      <nav
        className={`fixed top-0 inset-x-0 z-50 px-6 md:px-12 pt-5 pb-9 flex items-center justify-between pointer-events-none transition-[transform,color] duration-300 ${
          hidden && !mobileOpen ? '-translate-y-full' : ''
        }`}
        style={{ color: mobileOpen ? '#f0ece4' : 'var(--header-color)' }}
      >
        {/* Part-way down a page the header can land on top of a picture, so it gets a soft backing that fades out below it. */}
        <span
          aria-hidden
          className={`absolute inset-0 -z-10 transition-opacity duration-300 ${scrolled && !mobileOpen ? 'opacity-100' : 'opacity-0'}`}
          style={{ background: 'linear-gradient(to bottom, var(--header-veil) 45%, transparent)' }}
        />
        <a href="/" data-cursor="Home" className="pointer-events-auto font-serif text-2xl tracking-widest hover:opacity-60 transition-opacity duration-200">
          DEEPRODRAWS
        </a>

        <div className="hidden md:flex items-center gap-8 pointer-events-auto">
          {navLinks.map((link) => (
            <a key={link.label} href={resolveHref(link.href)} className={linkCls}>
              {link.label}
            </a>
          ))}
          <a
            href={resolveHref('#commission')}
            className="font-sans text-[10px] tracking-[0.3em] uppercase px-5 py-2.5 border border-current font-semibold min-h-[44px] flex items-center hover:opacity-60 transition-opacity duration-200"
          >
            Work With Me
          </a>
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden pointer-events-auto p-2 flex flex-col gap-[5px] min-w-[44px] min-h-[44px] items-center justify-center"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
        >
          <span className={`block w-6 h-[2px] bg-current transition-all duration-300 origin-center ${mobileOpen ? 'rotate-45 translate-y-[7px]' : ''}`} />
          <span className={`block w-6 h-[2px] bg-current transition-all duration-300 ${mobileOpen ? 'opacity-0 scale-x-0' : ''}`} />
          <span className={`block w-6 h-[2px] bg-current transition-all duration-300 origin-center ${mobileOpen ? '-rotate-45 -translate-y-[7px]' : ''}`} />
        </button>
      </nav>

      {/* Phone menu: a sheet of dark paper that slides across. */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, x: '100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '100%' }}
            transition={{ type: 'tween', duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[45] tone-dark flex flex-col items-center justify-center gap-10 md:hidden"
          >
            {navLinks.map((link, i) => (
              <motion.a
                key={link.label}
                href={resolveHref(link.href)}
                onClick={() => setMobileOpen(false)}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 + i * 0.06, ease: [0.16, 1, 0.3, 1], duration: 0.4 }}
                className="charcoal-type font-serif text-6xl text-chalk min-h-[44px] flex items-center"
              >
                {link.label.toUpperCase()}
              </motion.a>
            ))}
            <motion.a
              href={resolveHref('#commission')}
              onClick={() => setMobileOpen(false)}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, ease: [0.16, 1, 0.3, 1], duration: 0.4 }}
              className="font-sans text-xs tracking-[0.3em] uppercase border border-chalk text-chalk px-8 py-4 min-h-[44px] flex items-center"
            >
              Work With Me
            </motion.a>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
