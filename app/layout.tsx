import type { Metadata } from 'next'
import { Bebas_Neue, DM_Sans } from 'next/font/google'
import Script from 'next/script'
import CustomCursor from '@/components/CustomCursor'
import './globals.css'

const bebasNeue = Bebas_Neue({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-bebas',
  display: 'swap',
})

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-dm-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL('https://deeprodraws.com'),
  title: 'Charcoal Portraits & Pet Portraits in Belmont, CA · DeeproDraws',
  icons: {
    icon: [{ url: '/images/favicon.svg', type: 'image/svg+xml' }],
  },
  description:
    'Hand-drawn charcoal portraits, pet portraits, and fine art prints by Deepro C., a charcoal artist in Belmont, CA, taking commissions across San Mateo and the San Francisco Bay Area.',
  keywords: [
    'charcoal artist',
    'portrait artist',
    'custom portraits',
    'charcoal portraits',
    'pet portraits',
    'Belmont CA',
    'San Mateo',
    'San Francisco Bay Area',
    'DeeproDraws',
    'Deepro Chowdhury',
  ],
  openGraph: {
    title: 'Charcoal Portraits & Pet Portraits in Belmont, CA · DeeproDraws',
    description: 'Hand-drawn charcoal portraits by Deepro C. in Belmont, CA, for people across San Mateo and the San Francisco Bay Area.',
    type: 'website',
    url: 'https://deeprodraws.com/',
  },
  other: {
    'business-profile-verification': 'vIxb2_hPz0_DIrZcB2h2atxFbs9vCN0c0WoA2YYh-gk',
  },
}

// Business details for search engines. Only facts shown on the site itself: no street address, no reviews.
const businessData = {
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  '@id': 'https://deeprodraws.com/#business',
  name: 'DeeproDraws',
  description: 'Hand-drawn charcoal portraits, pet portraits, and fine art prints by Deepro, a charcoal artist based in Belmont, CA.',
  url: 'https://deeprodraws.com/',
  image: 'https://deeprodraws.com/images/the_godfather.jpeg',
  priceRange: 'From $75',
  address: { '@type': 'PostalAddress', addressLocality: 'Belmont', addressRegion: 'CA', addressCountry: 'US' },
  areaServed: [
    { '@type': 'City', name: 'Belmont, CA' },
    { '@type': 'City', name: 'San Mateo, CA' },
    { '@type': 'Place', name: 'San Francisco Bay Area' },
  ],
  sameAs: ['https://instagram.com/deeprodraws'],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bebasNeue.variable} ${dmSans.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(businessData) }} />
        <CustomCursor />
        {children}
        <Script src="https://forminit.com/sdk/v1/forminit.js" strategy="afterInteractive" />
      </body>
    </html>
  )
}
