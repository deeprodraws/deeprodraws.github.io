import { notFound } from 'next/navigation'
import CharcoalStage from '@/components/charcoal/Stage'
import Sheet from '@/components/charcoal/Sheet'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import PrintDetail from '@/components/PrintDetail'
import { prints } from '@/data/prints'

export function generateStaticParams() {
  return prints.map((p) => ({ slug: p.slug }))
}

export function generateMetadata({ params }: { params: { slug: string } }) {
  const print = prints.find((p) => p.slug === params.slug)
  return {
    title: print ? `${print.title} Print — DeeproDraws` : 'Print — DeeproDraws',
    description: print?.description[0] || 'Order a charcoal art print from DeeproDraws.',
    alternates: { canonical: `/prints/${params.slug}/` },
  }
}

export default function PrintPage({ params }: { params: { slug: string } }) {
  const print = prints.find((p) => p.slug === params.slug)
  if (!print) notFound()

  return (
    <CharcoalStage>
      <Navigation />
      <Sheet index={0}>
        <PrintDetail print={print!} />
      </Sheet>
      <Sheet index={1} tone="dark" last>
        <Footer />
      </Sheet>
    </CharcoalStage>
  )
}
