import type { CSSProperties, ReactNode } from 'react'

/**
 * A picture frame: black moulding with mitred corners, a white mat, and glass,
 * lit from the upper left like the 3D charcoal.
 */

const BLACK = '#161514'
const M = 'var(--moulding)'
// A faint grain along each piece of moulding, so the black reads as painted wood and not as a flat shape.
const grain = (alongX: boolean) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='480' height='480'><filter id='g' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${
      alongX ? '0.006 0.3' : '0.3 0.006'
    }' numOctaves='3' seed='${alongX ? 3 : 8}'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.5 0 0 0 -0.2'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>`,
  )}")`
const grainX = grain(true)
const grainY = grain(false)
// Light and shade across the moulding's rounded profile. The top and left pieces catch
// the lamp on their outer edge; the right and bottom pieces catch it on their inner lip.
const lit = (dir: string) =>
  `linear-gradient(${dir}, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.16) 10%, rgba(255,255,255,0.04) 34%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.3) 100%)`
const shaded = (dir: string) =>
  `linear-gradient(${dir}, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.25) 12%, rgba(0,0,0,0) 40%, rgba(255,255,255,0.05) 70%, rgba(255,255,255,0.16) 92%, rgba(255,255,255,0.3) 100%)`
const mouldings = [
  { clip: `polygon(0 0, 100% 0, calc(100% - ${M}) ${M}, ${M} ${M})`, background: `${lit('to bottom')} top / 100% ${M} no-repeat, ${grainX}, ${BLACK}` },
  { clip: `polygon(0 0, ${M} ${M}, ${M} calc(100% - ${M}), 0 100%)`, background: `${lit('to right')} left / ${M} 100% no-repeat, ${grainY}, ${BLACK}` },
  {
    clip: `polygon(100% 0, 100% 100%, calc(100% - ${M}) calc(100% - ${M}), calc(100% - ${M}) ${M})`,
    background: `${shaded('to left')} right / ${M} 100% no-repeat, ${grainY}, ${BLACK}`,
  },
  {
    clip: `polygon(0 100%, 100% 100%, calc(100% - ${M}) calc(100% - ${M}), ${M} calc(100% - ${M}))`,
    background: `${shaded('to top')} bottom / 100% ${M} no-repeat, ${grainX}, ${BLACK}`,
  },
]

type Props = {
  src: string
  alt: string
  /** Hang it slightly crooked, in degrees. */
  rotate?: number
  /** 'small' has a thinner moulding and mat, for thumbnails. */
  size?: 'normal' | 'small'
  /** Load straight away instead of waiting until it is near the screen. */
  eager?: boolean
  className?: string
  /** Anything extra to lay over the picture, such as a caption that appears on hover. */
  children?: ReactNode
}

export default function Frame({ src, alt, rotate = 0, size = 'normal', eager = false, className = '', children }: Props) {
  const small = size === 'small'
  return (
    <div
      className={`relative ${className}`}
      style={
        {
          '--moulding': small ? 'clamp(7px, 1vw, 12px)' : 'clamp(11px, 1.5vw, 21px)',
          padding: M,
          transform: rotate ? `rotate(${rotate}deg)` : undefined,
          // Dark backing, so no paper shows through the hairline joins when the frame is tilted.
          backgroundColor: '#0d0c0b',
          // A tight contact shadow plus a longer soft one, both falling down and to the right.
          boxShadow: '1px 2px 2px rgba(30,22,10,0.45), 7px 11px 14px rgba(30,22,10,0.3), 20px 30px 44px -10px rgba(30,22,10,0.5)',
        } as CSSProperties
      }
    >
      {/* The mat, with the moulding's shadow falling across its top and left edges. */}
      <div
        style={{
          backgroundColor: '#f5f2eb',
          backgroundImage: 'var(--paper-grain)',
          padding: small ? 'clamp(7px, 1.2vw, 16px)' : 'clamp(14px, 2.4vw, 36px)',
          boxShadow: 'inset 5px 6px 8px -3px rgba(20,14,6,0.6), inset -1px -1px 2px rgba(20,14,6,0.16)',
        }}
      >
        {/* The window cut in the mat: a bright bevelled edge, then the drawing set just below it. */}
        <div className="relative" style={{ boxShadow: '0 0 0 2px #fffdf8, -1px -1px 0 3px rgba(60,45,25,0.2)' }}>
          <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} className="block w-full" />
          <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 3px 4px 6px rgba(20,14,6,0.34)' }} />
          {children}
        </div>
      </div>
      {/* A faint reflection on the glass. */}
      <div
        aria-hidden
        className="absolute pointer-events-none"
        style={{
          inset: M,
          background:
            'linear-gradient(118deg, rgba(255,255,255,0.17) 0%, rgba(255,255,255,0.05) 18%, rgba(255,255,255,0) 36%, rgba(255,255,255,0) 72%, rgba(255,255,255,0.06) 100%)',
        }}
      />
      {mouldings.map((piece, i) => (
        <div key={i} aria-hidden className="absolute inset-0 pointer-events-none" style={{ clipPath: piece.clip, background: piece.background }} />
      ))}
    </div>
  )
}
