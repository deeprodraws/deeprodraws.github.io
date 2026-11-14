import CharcoalText from './charcoal/CharcoalText'
import PencilRule from './charcoal/PencilRule'

const achievements = [
  {
    label: 'Congressional Art Competition',
    detail: "Recognized at the 2025 Congressional Art Competition, California's 15th District. Selected from entries across the district.",
  },
  {
    label: 'Showcase Exhibitor',
    detail: 'The Yard Coffee in Redwood City. Curated group show of original charcoal works.',
  },
  {
    label: 'Award of Excellence, San Mateo County',
    detail: 'Recognized at the county level for outstanding artistic achievement.',
  },
]

export default function Achievements() {
  return (
    <div className="min-h-[inherit] flex flex-col justify-center px-6 md:px-12 pt-28 pb-24">
      <div className="relative w-full max-w-5xl mx-auto">
        <p className="font-sans text-[10px] tracking-[0.4em] uppercase text-ink/60 mb-5">Recognition</p>
        <CharcoalText lines={['AWARDS']} size="clamp(4.5rem, 14vw, 11rem)" seed={5} />

        <div className="mt-14">
          {achievements.map((item, i) => (
            <div key={item.label} className="relative">
              <PencilRule seed={i + 1} />
              <div className="relative py-10 md:py-12">
                {/* A huge, faint number behind each entry */}
                <span
                  className="charcoal-type absolute top-2 right-0 font-serif leading-none text-ink/[0.07] select-none pointer-events-none"
                  style={{ fontSize: 'clamp(6rem, 18vw, 14rem)' }}
                  aria-hidden
                >
                  {String(i + 1).padStart(2, '0')}
                </span>

                <div className="relative flex flex-col md:flex-row md:gap-16">
                  <span className="font-sans text-[10px] tracking-[0.4em] uppercase text-ink/50 mb-4 md:mb-0 md:w-12 shrink-0 pt-1">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <p className="charcoal-type font-serif text-[clamp(2rem,5vw,3.5rem)] leading-[1] mb-4">{item.label}</p>
                    <p className="font-sans text-sm text-ink/65 leading-relaxed max-w-xl">{item.detail}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
          <PencilRule seed={9} />
        </div>

        {/* Where broken pieces of charcoal land once this sheet is uncovered. */}
        <div data-chunk="4" data-angle="-24" className="absolute right-[6%] top-[3rem] md:top-[5rem] w-px h-px" />
        <div data-chunk="1" data-angle="62" className="hidden md:block absolute right-[21%] top-[8rem] w-px h-px" />
        <div data-chunk="3" data-angle="12" className="absolute left-[38%] bottom-[-3.75rem] w-px h-px" />
      </div>
    </div>
  )
}
