// Deploying to deeprodraws.com or deeprodraws.github.io (site root)? Leave basePath empty.
// Deploying to username.github.io/reponame? Set it to '/reponame'.
const basePath = ''

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  basePath,
  // Files in /public aren't rewritten by Next, so components that load them
  // directly (like the hero video) read the prefix from here.
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
}

module.exports = nextConfig
