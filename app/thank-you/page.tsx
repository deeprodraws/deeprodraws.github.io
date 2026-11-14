import CharcoalStage from '@/components/charcoal/Stage'
import Sheet from '@/components/charcoal/Sheet'
import CharcoalText from '@/components/charcoal/CharcoalText'
import RoughButton from '@/components/charcoal/RoughButton'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'

export const metadata = {
  title: 'Thank You — DeeproDraws',
  description: 'Thanks for your order.',
  robots: { index: false },
}

// Square sends customers here after they pay. Anyone can type this address,
// so the page only says thanks: orders are placed by the server's webhook,
// never by visiting this page.
export default function ThankYouPage() {
  return (
    <CharcoalStage>
      <Navigation />
      <Sheet index={0}>
        <main className="min-h-[inherit] flex flex-col justify-center px-6 md:px-12 pt-32 pb-24">
          <div className="relative w-full max-w-3xl mx-auto">
            {/* Where broken pieces of charcoal land. */}
            <div data-chunk="4" data-angle="-28" className="hidden md:block absolute right-[-4%] top-[55%] w-px h-px" />
            <div data-chunk="1" data-angle="36" className="hidden md:block absolute right-[9%] bottom-[-1rem] w-px h-px" />
            <p className="font-sans text-[10px] tracking-[0.4em] uppercase text-ink/60 mb-5">Order received</p>
            <CharcoalText as="h1" lines={['THANK YOU']} narrowLines={['THANK', 'YOU']} size="clamp(5rem, 18vw, 12rem)" seed={23} />

            <div className="mt-10 max-w-md space-y-4 font-sans text-sm md:text-base text-ink/75 leading-relaxed">
              <p>Your print is on its way to being made. Every one is printed to order, just for you.</p>
              <p>Square has emailed your receipt. If anything looks wrong with your order, reply to that email or write to me directly.</p>
            </div>

            <div className="mt-12 flex flex-wrap gap-4">
              <RoughButton href="/prints" variant="ink">
                See More Prints
              </RoughButton>
              <RoughButton href="mailto:mikichowdhury@gmail.com" variant="outline" cursor="Email">
                Email Me
              </RoughButton>
            </div>
          </div>
        </main>
      </Sheet>
      <Sheet index={1} tone="dark" last>
        <Footer />
      </Sheet>
    </CharcoalStage>
  )
}
