import Frame from './charcoal/Frame'
import PencilRule from './charcoal/PencilRule'

export default function Testimonials() {
  return (
    <div className="min-h-[inherit] flex flex-col justify-center px-6 md:px-12 pt-28 pb-24">
      <div className="relative w-full max-w-6xl mx-auto grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-14 md:gap-20 items-center">
        {/* Where broken pieces of charcoal land once this sheet is uncovered. */}
        <div data-chunk="2" data-angle="14" data-size="0.85" className="hidden md:block absolute right-[6%] bottom-[-5.5rem] w-px h-px" />
        <div data-chunk="3" data-angle="-20" className="absolute left-[44%] bottom-[-4.5rem] w-px h-px" />
        <div className="max-w-sm md:max-w-none mx-auto w-full">
          <Frame src="/images/basketball.jpeg" alt="Above the Rim, charcoal drawing of a basketball player" rotate={-1.2} />
        </div>

        <figure>
          <span className="charcoal-type font-serif leading-none text-ink/25 select-none block -mb-8" style={{ fontSize: 'clamp(5rem, 12vw, 9rem)' }} aria-hidden>
            &ldquo;
          </span>
          <blockquote className="charcoal-type font-serif text-[clamp(1.7rem,3.2vw,2.8rem)] leading-[1.2]">
            Deepro&apos;s piece is a demonstration of inspiration through portraying such a captivating art form of a basketball player, it truly inspires me to
            pursue my dreams and fulfill my potential.
          </blockquote>
          <PencilRule seed={6} className="mt-10 mb-5" />
          <figcaption>
            <p className="font-sans text-base font-semibold">Salem Swift</p>
            <p className="font-sans text-xs text-ink/60 mt-1 tracking-[0.2em] uppercase">Charcoal Portrait Client</p>
          </figcaption>
        </figure>
      </div>
    </div>
  )
}
