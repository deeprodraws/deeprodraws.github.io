import CharcoalStage from '@/components/charcoal/Stage'
import Sheet from '@/components/charcoal/Sheet'
import CharcoalText from '@/components/charcoal/CharcoalText'
import PencilRule from '@/components/charcoal/PencilRule'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import { PrintWall } from '@/components/Prints'

export const metadata = {
  title: 'Prints — DeeproDraws',
  description: 'Original charcoal work, printed on premium paper and shipped to your door.',
}

export default function PrintsIndexPage() {
  return (
    <CharcoalStage>
      <Navigation />
      <Sheet index={0}>
        <main className="px-6 md:px-12 pt-32 md:pt-40 pb-24 md:pb-36">
          <div className="relative max-w-6xl mx-auto">
            {/* Where broken pieces of charcoal land. */}
            <div data-chunk="2" data-angle="-21" className="hidden md:block absolute right-[6%] top-[4rem] w-px h-px" />
            <div data-chunk="1" data-angle="48" className="absolute right-[4%] md:right-[26%] top-[13rem] md:top-[10rem] w-px h-px" />
            <p className="font-sans text-[10px] tracking-[0.4em] uppercase text-ink/60 mb-5">Available Now</p>
            <CharcoalText as="h1" lines={['PRINTS']} size="clamp(5rem, 18vw, 14rem)" seed={21} />
            <p className="font-sans text-sm md:text-base text-ink/75 mt-8 max-w-md leading-relaxed">
              Original charcoal work, printed on archival paper and shipped free within the U.S.
            </p>
            <PencilRule seed={5} className="mt-12 mb-16 md:mb-20" />

            <PrintWall />

            <p className="font-sans text-sm text-ink/65 mt-20 max-w-md leading-relaxed">
              Don&rsquo;t see what you&rsquo;re looking for?{' '}
              <a
                href="https://instagram.com/deeprodraws"
                target="_blank"
                rel="noopener noreferrer"
                className="text-ink border-b border-ink/40 hover:border-ink pb-px transition-colors"
              >
                DM me on Instagram
              </a>{' '}
              — most pieces are available on request.
            </p>
          </div>
        </main>
      </Sheet>
      <Sheet index={1} tone="dark" last>
        <Footer />
      </Sheet>
    </CharcoalStage>
  )
}
