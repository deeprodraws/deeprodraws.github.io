import type { MetadataRoute } from 'next'

export const dynamic = 'force-static'

// Every crawler may read the whole site. Google and OpenAI's search crawler are named
// so it is plain that neither is blocked.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: 'Googlebot', allow: '/' },
      { userAgent: 'OAI-SearchBot', allow: '/' },
      { userAgent: '*', allow: '/' },
    ],
    sitemap: 'https://deeprodraws.com/sitemap.xml',
  }
}
