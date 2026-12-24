import CharcoalText from './charcoal/CharcoalText'
import PencilRule from './charcoal/PencilRule'

const facts = [
  'Based in Belmont, CA',
  'Congressional Art Competition 2025, CA-15',
  'Taking commissions now',
  'Pet portraits a specialty',
]

/** Chalk on dark paper. */
export default function About() {
  return (
    <div className="min-h-[inherit] flex flex-col justify-center px-6 md:px-12 pt-28 pb-24">
      <div className="w-full max-w-5xl mx-auto">
        <p className="font-sans text-[10px] tracking-[0.4em] uppercase text-chalk/50 mb-8">About</p>

        <CharcoalText
          as="p"
          mode="chalk"
          lines={['I DRAW WHAT', 'THE CAMERA', "CAN'T CAPTURE."]}
          size="clamp(3.4rem, 10.5vw, 10rem)"
          seed={11}
        />

        <PencilRule tone="dark" seed={4} className="mt-12 mb-10" />

        <div className="grid md:grid-cols-2 gap-10">
          <p className="font-sans text-lg text-chalk/75 leading-[1.7]">
            I&apos;m Deepro, a charcoal artist based in Belmont, CA, drawing portraits by hand for people across San Mateo and the San Francisco Bay Area.
            People, pets, landscapes, the moments worth keeping. Just paper, charcoal, and what&apos;s real.
          </p>

          <ul>
            {facts.map((fact, i) => (
              <li key={fact} className="flex items-center gap-3 border-b border-chalk/15 py-4 first:pt-0 last:border-0 last:pb-0">
                <span className="font-sans text-[10px] tracking-[0.3em] text-chalk/40 w-8 shrink-0">{String(i + 1).padStart(2, '0')}</span>
                {fact === 'Pet portraits a specialty' ? (
                  <a href="/pet-portraits/" className="font-sans text-sm text-chalk/80 font-medium border-b border-chalk/40 hover:border-chalk pb-px transition-colors">
                    {fact}
                  </a>
                ) : (
                  <span className="font-sans text-sm text-chalk/80 font-medium">{fact}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
