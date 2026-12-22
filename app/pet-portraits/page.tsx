import type { Metadata } from 'next'
import CharcoalStage from '@/components/charcoal/Stage'
import Sheet from '@/components/charcoal/Sheet'
import CharcoalText from '@/components/charcoal/CharcoalText'
import PencilRule from '@/components/charcoal/PencilRule'
import Frame from '@/components/charcoal/Frame'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import { artworkAlt } from '@/data/artworkAlt'

export const metadata: Metadata = {
  title: 'Charcoal Pet Portraits in Belmont, CA & the Bay Area — DeeproDraws',
  description:
    'Hand-drawn charcoal pet portraits from your photos by Deepro, an artist in Belmont, CA. 9×12 in from $75, usually ready in 1–2 weeks. Pickup in Belmont or shipping across the US.',
  alternates: { canonical: '/pet-portraits/' },
  openGraph: {
    title: 'Charcoal Pet Portraits — DeeproDraws',
    description: 'Hand-drawn charcoal pet portraits from your photos. Belmont, CA, San Mateo and the San Francisco Bay Area.',
    url: '/pet-portraits/',
    images: ['/images/cavapoo.jpeg'],
  },
}

// Commissioned pet portraits from the gallery. `shape` is height divided by width.
const pets = [
  { title: 'Teddy', year: '2026', file: 'cavapoo.jpeg', shape: 5 / 4 },
  { title: 'Food on my Mind', year: '2025', file: 'lying_dog.jpeg', shape: 3 / 4 },
  { title: 'Curled', year: '2025', file: 'cat_in_a_basket.jpeg', shape: 5 / 4 },
]

const steps = [
  {
    title: 'Reach out',
    text: 'Tell me about your pet through the commission form and upload a few photos. I’ll get back to you within 48 hours.',
  },
  { title: 'Pick a size', text: 'Choose 9 × 12 in, 18 × 24 in, or a custom size, and we settle the details together.' },
  { title: 'I draw', text: 'Your portrait is drawn by hand in charcoal on paper. Most are finished in 1–2 weeks.' },
  { title: 'Pickup or shipping', text: 'Pick it up in Belmont, or I’ll ship it anywhere in the United States.' },
]

const sizes = [
  { size: '9 × 12 in', price: 'From $75' },
  { size: '18 × 24 in', price: 'Quoted' },
  { size: 'Custom size', price: 'Quoted' },
]

// The same questions and answers feed the visible FAQ and the FAQPage data, so they always match.
const faqs = [
  {
    q: 'How much does a pet portrait cost?',
    a: 'A 9 × 12 inch charcoal pet portrait starts at $75. 18 × 24 inch and custom sizes are quoted after you reach out.',
  },
  {
    q: 'How long does a pet portrait take?',
    a: 'Most pet portraits take 1–2 weeks once we’ve agreed on the details.',
  },
  {
    q: 'Can I pick up my portrait, or do you ship?',
    a: 'Both. You can pick up your portrait in Belmont, CA, or I can ship it anywhere in the United States.',
  },
  {
    q: 'What photos should I send?',
    a: 'Send the clearest photos you have of your pet. You can upload them with the commission form, up to 60 MB in total.',
  },
  {
    q: 'Do you work with people outside Belmont?',
    a: 'Yes. I’m based in Belmont and draw pets for people across San Mateo County and the San Francisco Bay Area, and I ship finished portraits anywhere in the US.',
  },
]

const faqData = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
}

const label = 'font-sans text-[10px] tracking-[0.4em] uppercase text-ink/60'
const link = 'text-ink border-b border-ink/40 hover:border-ink pb-px transition-colors'

export default function PetPortraitsPage() {
  return (
    <CharcoalStage>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqData) }} />
      <Navigation />
      <Sheet index={0}>
        <main className="px-6 md:px-12 pt-32 md:pt-40 pb-24 md:pb-36">
          <div className="relative max-w-6xl mx-auto">
            {/* Where broken pieces of charcoal land. */}
            <div data-chunk="2" data-angle="-21" className="hidden md:block absolute right-[6%] top-[4rem] w-px h-px" />
            <p className={`${label} mb-5`}>Commissions</p>
            <CharcoalText as="h1" lines={['PET', 'PORTRAITS']} size="clamp(5rem, 18vw, 14rem)" seed={23} />
            <p className="font-sans text-sm md:text-base text-ink/75 mt-8 max-w-lg leading-relaxed">
              Hand-drawn charcoal portraits of your dog, cat, or other pet, made from your photos. I&rsquo;m Deepro, a charcoal artist in Belmont, CA,
              drawing pets for people across San Mateo and the San Francisco Bay Area, and shipping anywhere in the US.
            </p>
            <PencilRule seed={5} className="mt-12 mb-16 md:mb-20" />

            <section aria-labelledby="pet-work">
              <h2 id="pet-work" className={`${label} mb-10`}>
                Commissioned pet portraits
              </h2>
              <ul className="grid sm:grid-cols-3 gap-12 sm:gap-8 items-start">
                {pets.map((pet, i) => (
                  <li key={pet.file}>
                    <Frame src={`/images/wall/${pet.file.replace(/\.jpeg$/, '.webp')}`} alt={artworkAlt[pet.file]} ratio={1 / pet.shape} rotate={[-0.8, 0.5, -0.3][i]} />
                    <p className="pt-4 flex justify-between gap-4 font-sans text-[10px] tracking-[0.25em] uppercase text-ink/70">
                      <span>{pet.title}</span>
                      <span className="shrink-0">{pet.year}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <PencilRule seed={7} className="mt-20 mb-16" />

            <section aria-labelledby="how" className="grid md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-10 md:gap-16">
              <h2 id="how" className="font-serif text-5xl md:text-6xl leading-none">
                How it works
              </h2>
              <ol>
                {steps.map((step, i) => (
                  <li key={step.title} className="flex gap-5 border-b border-ink/15 py-5 first:pt-0 last:border-0">
                    <span className="font-sans text-[10px] tracking-[0.3em] text-ink/50 w-8 shrink-0 pt-1">{String(i + 1).padStart(2, '0')}</span>
                    <span>
                      <span className="block font-sans text-sm font-semibold">{step.title}</span>
                      <span className="block font-sans text-sm text-ink/75 leading-relaxed mt-1">{step.text}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>

            <PencilRule seed={8} className="mt-20 mb-16" />

            <section aria-labelledby="sizes" className="grid md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-10 md:gap-16">
              <h2 id="sizes" className="font-serif text-5xl md:text-6xl leading-none">
                Sizes &amp; price
              </h2>
              <div>
                <dl>
                  {sizes.map((s) => (
                    <div key={s.size} className="flex justify-between gap-6 border-b border-ink/15 py-4 first:pt-0">
                      <dt className="font-sans text-sm font-semibold">{s.size}</dt>
                      <dd className="font-sans text-sm text-ink/75">{s.price}</dd>
                    </div>
                  ))}
                </dl>
                <p className="font-sans text-sm text-ink/75 leading-relaxed mt-6 max-w-md">
                  Turnaround: usually 1&ndash;2 weeks. Pickup in Belmont, CA, or shipping anywhere in the United States.
                </p>
              </div>
            </section>

            <PencilRule seed={9} className="mt-20 mb-16" />

            <section aria-labelledby="faq" className="grid md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-10 md:gap-16">
              <h2 id="faq" className="font-serif text-5xl md:text-6xl leading-none">
                Questions
              </h2>
              <dl>
                {faqs.map(({ q, a }) => (
                  <div key={q} className="border-b border-ink/15 py-5 first:pt-0 last:border-0">
                    <dt className="font-sans text-sm font-semibold">{q}</dt>
                    <dd className="font-sans text-sm text-ink/75 leading-relaxed mt-2">{a}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <p className="font-sans text-sm md:text-base text-ink/75 mt-20 max-w-md leading-relaxed">
              Ready to start?{' '}
              <a href="/#commission" className={link}>
                Request a pet portrait
              </a>{' '}
              and choose &ldquo;Pet Portrait&rdquo; on the form.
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
