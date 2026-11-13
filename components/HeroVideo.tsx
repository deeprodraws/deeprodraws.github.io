'use client'

import { useEffect, useRef, useState } from 'react'

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? ''
const videoPath = (file: string) => `${BASE_PATH}/video/${file}`

// WebM is only shipped where it came out smaller than the MP4 (desktop only).
const WEBM_SIZES = ['1080']

type NetworkInformation = { saveData?: boolean; effectiveType?: string }

function shouldShowPosterOnly() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection
  if (!connection) return false
  return Boolean(connection.saveData) || connection.effectiveType === '2g' || connection.effectiveType === 'slow-2g'
}

// <source media="..."> isn't honored consistently for <video>, so the file is
// chosen here and set as a single src.
function pickVideo() {
  const size = window.matchMedia('(max-width: 767px)').matches ? '720' : '1080'
  const probe = document.createElement('video')
  const webm = WEBM_SIZES.includes(size) && probe.canPlayType('video/webm; codecs="vp9"') !== ''
  return {
    src: videoPath(`hero-${size}.${webm ? 'webm' : 'mp4'}`),
    poster: videoPath(size === '720' ? 'hero-poster-960.jpg' : 'hero-poster.jpg'),
  }
}

/**
 * Looping background video for the hero. The poster image renders in the
 * static HTML (it's the LCP element); the video is attached after the page is
 * interactive and fades in over the poster once it can play.
 */
export default function HeroVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [video, setVideo] = useState<{ src: string; poster: string } | null>(null)
  const [canPlay, setCanPlay] = useState(false)

  useEffect(() => {
    if (shouldShowPosterOnly()) return
    const attach = () => setVideo(pickVideo())
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(attach, { timeout: 2000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(attach, 200)
    return () => clearTimeout(id)
  }, [])

  // Only play while the hero is on screen and the tab is visible.
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    let onScreen = true
    const sync = () => {
      if (onScreen && document.visibilityState === 'visible') {
        el.play().catch(() => {
          // Autoplay refused (e.g. iOS Low Power Mode): the poster stays visible.
        })
      } else {
        el.pause()
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      sync()
    })
    observer.observe(el)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [video])

  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      <picture>
        <source media="(max-width: 767px)" srcSet={videoPath('hero-poster-960.jpg')} />
        <img
          src={videoPath('hero-poster.jpg')}
          alt=""
          fetchPriority="high"
          loading="eager"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      </picture>

      {video && (
        <video
          ref={videoRef}
          src={video.src}
          poster={video.poster}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          tabIndex={-1}
          disablePictureInPicture
          onCanPlay={() => setCanPlay(true)}
          className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ${
            canPlay ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  )
}
