/**
 * The geometry of a page being peeled away.
 *
 * A sheet is rolled back over itself around an imaginary cylinder. The roll
 * starts at the bottom-right corner of the screen, travels up the page, and
 * carries the sheet off past the top-left, the way you would flip over a page
 * of a sketchpad that is bound along its top edge.
 *
 * Two things use these numbers and must agree exactly: the web page, which
 * hides the part of a section that has been peeled away, and the 3D scene,
 * which draws that peeled part as curling paper.
 */

export interface Crease {
  /** Direction across the crease, pointing at the peeled side. Measured from the centre of the screen, with y pointing up. */
  nx: number
  ny: number
  /** Where the crease is: every point on it has x * nx + y * ny equal to this. In pixels. */
  d: number
  /** Radius of the roll, in pixels. */
  radius: number
}

/** The crease for a point `p` (0..1) through the peel, on a screen `vw` by `vh` pixels. */
export function creaseAt(p: number, vw: number, vh: number): Crease {
  const hw = vw / 2
  const hh = vh / 2
  // The crease starts out slanted (a corner lifting) and levels off as it goes.
  const theta = 0.36 - 0.24 * p
  const nx = Math.sin(theta)
  const ny = -Math.cos(theta)
  const radius = vh * (0.05 + 0.055 * Math.sin(Math.PI * p))
  const start = hw * nx - hh * ny // just touching the bottom-right corner
  const end = -hw * nx + hh * ny - vh * 0.18 // crease, and its shadow, clear of the top-left corner
  return { nx, ny, d: start + (end - start) * p, radius }
}

/**
 * A CSS `clip-path` that keeps only the part of an element that has not been
 * peeled yet. `rect` is where the element is on screen. `overlap` lets the flat
 * page run a few pixels under the curling paper so no gap can show between them.
 */
export function peelClip(crease: Crease, vw: number, vh: number, rect: { left: number; top: number; width: number; height: number }, overlap = 2): string {
  const { nx, ny } = crease
  const limit = crease.d + overlap
  // How far past the crease a point of the element is (negative = still flat). Element coordinates in, screen maths inside.
  const past = (x: number, y: number) => (rect.left + x - vw / 2) * nx + (vh / 2 - (rect.top + y)) * ny - limit
  const corners: [number, number][] = [
    [0, 0],
    [rect.width, 0],
    [rect.width, rect.height],
    [0, rect.height],
  ]
  const kept: string[] = []
  for (let i = 0; i < 4; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % 4]
    const pa = past(a[0], a[1])
    const pb = past(b[0], b[1])
    if (pa <= 0) kept.push(`${a[0].toFixed(1)}px ${a[1].toFixed(1)}px`)
    if (pa <= 0 !== pb <= 0) {
      const t = pa / (pa - pb)
      kept.push(`${(a[0] + (b[0] - a[0]) * t).toFixed(1)}px ${(a[1] + (b[1] - a[1]) * t).toFixed(1)}px`)
    }
  }
  return kept.length < 3 ? 'polygon(0 0, 0 0, 0 0)' : `polygon(${kept.join(', ')})`
}
