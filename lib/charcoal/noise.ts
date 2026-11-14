// Small, fast procedural noise shared by the charcoal lettering and the 3D charcoal textures.

export function hash2(ix: number, iy: number, seed = 0): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967295
}

/** Smooth value noise in 0..1. `periodX` makes it wrap horizontally (for textures around a cylinder). */
export function vnoise(x: number, y: number, seed = 0, periodX = 0): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  let xa = x0
  let xb = x0 + 1
  if (periodX > 0) {
    xa = ((xa % periodX) + periodX) % periodX
    xb = ((xb % periodX) + periodX) % periodX
  }
  const a = hash2(xa, y0, seed)
  const b = hash2(xb, y0, seed)
  const c = hash2(xa, y0 + 1, seed)
  const d = hash2(xb, y0 + 1, seed)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** Layered noise in 0..1. */
export function fbm(x: number, y: number, octaves = 4, seed = 0, periodX = 0): number {
  let amp = 0.5
  let freq = 1
  let sum = 0
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise(x * freq, y * freq, seed + i * 17, periodX > 0 ? periodX * freq : 0)
    norm += amp
    amp *= 0.5
    freq *= 2
  }
  return sum / norm
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}
