import CharcoalStage from '@/components/charcoal/Stage'
import Sheet from '@/components/charcoal/Sheet'
import Navigation from '@/components/Navigation'
import Hero from '@/components/Hero'
import Gallery from '@/components/Gallery'
import About from '@/components/About'
import Achievements from '@/components/Achievements'
import Commissions from '@/components/Commissions'
import Prints from '@/components/Prints'
import Testimonials from '@/components/Testimonials'
import Footer from '@/components/Footer'

export const metadata = {
  alternates: { canonical: '/' },
}

/**
 * The homepage is a stack of sheets. Scrolling to the end of one peels it away
 * to show the next. `index` is each sheet's place in the stack, and `tone`
 * makes it light drawing paper (the default) or dark paper with chalk lettering.
 */
export default function Home() {
  return (
    <CharcoalStage>
      <Navigation />
      <main>
        <Hero />
        <Sheet index={1} id="gallery">
          <Gallery />
        </Sheet>
        <Sheet index={2} id="about" tone="dark">
          <About />
        </Sheet>
        <Sheet index={3} id="achievements">
          <Achievements />
        </Sheet>
        <Sheet index={4} id="commission" tone="dark">
          <Commissions />
        </Sheet>
        <Sheet index={5} id="prints">
          <Prints />
        </Sheet>
        <Sheet index={6} id="testimonials">
          <Testimonials />
        </Sheet>
      </main>
      <Sheet index={7} tone="dark" last>
        <Footer />
      </Sheet>
    </CharcoalStage>
  )
}
