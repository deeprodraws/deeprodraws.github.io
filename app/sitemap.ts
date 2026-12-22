import type { MetadataRoute } from 'next'
import { prints } from '@/data/prints'

export const dynamic = 'force-static'

const site = 'https://deeprodraws.com'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${site}/` },
    { url: `${site}/pet-portraits/` },
    { url: `${site}/prints/` },
    ...prints.map((p: { slug: string }) => ({ url: `${site}/prints/${p.slug}/` })),
  ]
}
