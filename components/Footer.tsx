import CharcoalText from './charcoal/CharcoalText'
import PencilRule from './charcoal/PencilRule'
import RoughButton from './charcoal/RoughButton'

const navLinks = [
  { label: 'Gallery', href: '/#gallery' },
  { label: 'About', href: '/#about' },
  { label: 'Awards', href: '/#achievements' },
  { label: 'Prints', href: '/prints/' },
  { label: 'Work With Me', href: '/#commission' },
]

const linkCls = 'font-sans text-sm text-chalk/60 hover:text-chalk transition-colors duration-200 min-h-[44px] flex items-center gap-2.5'

/** The last sheet: chalk on dark paper. */
export default function Footer() {
  return (
    <footer className="min-h-[inherit] flex flex-col justify-between gap-20 px-6 md:px-12 pt-28 md:pt-36 pb-10">
      <div className="w-full max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-end sm:justify-between gap-8">
        <div>
          <p className="font-sans text-[10px] tracking-[0.4em] uppercase text-chalk/50 mb-5">Commissions open</p>
          <p className="charcoal-type font-serif text-[clamp(2.4rem,6vw,4.75rem)] leading-[0.95] max-w-2xl">Someone you love, drawn by hand.</p>
        </div>
        <RoughButton href="/#commission" variant="chalk" cursor="Contact" className="self-start sm:self-auto shrink-0">
          Start a Commission
        </RoughButton>
      </div>

      <div className="w-full max-w-7xl mx-auto">
        <a href="/" aria-label="DeeproDraws, back to the top" className="block mb-12 hover:opacity-70 transition-opacity duration-200">
          <CharcoalText as="p" mode="chalk" lines={['DEEPRODRAWS']} narrowLines={['DEEPRO', 'DRAWS']} size="clamp(5.5rem, 16vw, 13rem)" seed={17} />
        </a>

        <PencilRule tone="dark" seed={2} />
        <div className="pt-8 flex flex-col md:flex-row md:items-start md:justify-between gap-8">
          <div className="flex flex-col gap-1">
            <p className="font-sans text-[10px] tracking-[0.4em] uppercase text-chalk/40 mb-2">Connect</p>
            <a href="https://instagram.com/deeprodraws" target="_blank" rel="noopener noreferrer" data-cursor="Follow" className={linkCls}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <rect x="2" y="2" width="20" height="20" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" stroke="none" />
              </svg>
              @deeprodraws
            </a>
            <a href="mailto:mikichowdhury@gmail.com" data-cursor="Email" className={linkCls}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              mikichowdhury@gmail.com
            </a>
          </div>

          <nav className="flex flex-col" aria-label="Footer">
            <p className="font-sans text-[10px] tracking-[0.4em] uppercase text-chalk/40 mb-2">Navigate</p>
            {navLinks.map((link) => (
              <a key={link.label} href={link.href} className={linkCls}>
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <PencilRule tone="dark" seed={8} className="mt-8" />
        <p className="font-sans text-xs text-chalk/35 pt-5">© 2026 Deepro Chowdhury · DeeproDraws</p>
      </div>
    </footer>
  )
}
