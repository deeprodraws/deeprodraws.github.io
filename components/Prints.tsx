import Link from 'next/link'
import CharcoalText from './charcoal/CharcoalText'
import Frame from './charcoal/Frame'
import RoughButton from './charcoal/RoughButton'
import { prints } from '@/data/prints'

/** The prints, each shown framed. Used on the homepage and on the prints page. */
export function PrintWall() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-8 md:gap-x-14 gap-y-14 md:gap-y-20 items-end">
      {prints.map((print, i) => (
        <Link key={print.slug} href={`/prints/${print.slug}`} data-cursor="View" className="group block">
          <div className="transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5">
            <Frame src={`/images/${print.image}`} alt={`${print.title}, charcoal print`} rotate={[-0.7, 0.5, -0.3, 0.8, -0.5][i % 5]} />
          </div>
          <span className="pt-5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4">
            <span className="font-sans text-sm font-semibold">{print.title}</span>
            <span className="font-sans text-[10px] tracking-[0.25em] uppercase text-ink/60 tabular-nums">From {print.startingPrice}</span>
          </span>
        </Link>
      ))}
    </div>
  )
}

export default function Prints() {
  return (
    <div className="px-6 md:px-12 pt-28 md:pt-36 pb-24 md:pb-36">
      <div className="relative max-w-6xl mx-auto">
        <p className="font-sans text-[10px] tracking-[0.4em] uppercase text-ink/60 mb-5">Prints</p>
        <CharcoalText lines={['TAKE ONE HOME']} narrowLines={['TAKE ONE', 'HOME']} size="clamp(4.5rem, 14vw, 11rem)" seed={13} />
        <div className="mt-8 mb-16 md:mb-20 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-8">
          <p className="font-sans text-sm md:text-base text-ink/75 leading-relaxed max-w-md">
            Original charcoal artwork available as high-quality prints. Free shipping within the U.S.
          </p>
          <RoughButton href="/prints" variant="outline" cursor="Shop">
            See All Prints
          </RoughButton>
        </div>

        <PrintWall />

        {/* Where broken pieces of charcoal land once this sheet is uncovered. */}
        <div data-chunk="5" data-angle="-17" data-size="0.8" className="hidden lg:block absolute right-[2%] top-[1.5rem] w-px h-px" />
        <div data-chunk="0" data-angle="27" className="absolute left-[30%] bottom-[-4.25rem] w-px h-px" />
        <div data-chunk="1" data-angle="-48" className="hidden md:block absolute right-[8%] bottom-[-5rem] w-px h-px" />
      </div>
    </div>
  )
}
