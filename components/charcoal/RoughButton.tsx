import type { CSSProperties, ReactNode } from 'react'
import { CHALK, INK, PAPER } from './stage-state'

type Variant = 'ink' | 'outline' | 'chalk' | 'chalk-outline'

type Props = {
  /** 'ink' and 'outline' are for paper; 'chalk' and 'chalk-outline' are for dark paper. */
  variant: Variant
  children: ReactNode
  /** With a link address it is a link; without one it is a button. */
  href?: string
  type?: 'button' | 'submit'
  onClick?: () => void
  disabled?: boolean
  /** The word the custom cursor shows over it. */
  cursor?: string
  target?: string
  rel?: string
  className?: string
}

/**
 * A button whose shape is roughened and speckled like a block of charcoal
 * shading. Hovering lifts it off the page, so it casts a shadow, and on filled
 * buttons it also sets the specks "boiling": they jump to new places a few
 * times a second, then hold still again when the pointer leaves.
 * (The filters live in Stage.tsx; the hover rules are in globals.css.)
 */
export default function RoughButton({ variant, children, href, type = 'button', onClick, disabled, cursor, target, rel, className = '' }: Props) {
  const filled = variant === 'ink' || variant === 'chalk'
  const onDark = variant === 'chalk' || variant === 'chalk-outline'
  const fill: CSSProperties = filled ? { background: onDark ? CHALK : INK } : { border: `2px solid ${onDark ? CHALK : INK}` }
  const color = variant === 'ink' ? PAPER : variant === 'chalk' ? INK : onDark ? CHALK : INK
  // On dark paper a dark shadow would be invisible, so those buttons get a faint chalk-dust glow instead.
  const shadow = onDark ? '0 10px 16px rgba(240, 236, 228, 0.22)' : '5px 12px 9px rgba(48, 32, 10, 0.42)'
  const classes = `rough-button relative inline-flex items-center justify-center text-center min-h-[48px] px-8 py-4 font-sans text-[11px] tracking-[0.28em] uppercase font-semibold transition-[transform,filter] duration-200 ease-out hover:-translate-y-1 hover:[filter:drop-shadow(var(--lift-shadow))] focus-visible:-translate-y-1 focus-visible:[filter:drop-shadow(var(--lift-shadow))] disabled:opacity-60 disabled:cursor-wait ${className}`
  const style = { '--lift-shadow': shadow } as CSSProperties
  const inner = (
    <>
      <span aria-hidden className={`rough-fill absolute inset-0 ${filled ? 'rough-boils' : ''}`} style={fill} />
      <span className="relative" style={{ color }}>
        {children}
      </span>
    </>
  )
  return href ? (
    <a href={href} target={target} rel={rel} data-cursor={cursor} className={classes} style={style}>
      {inner}
    </a>
  ) : (
    <button type={type} onClick={onClick} disabled={disabled} data-cursor={cursor} className={classes} style={style}>
      {inner}
    </button>
  )
}
