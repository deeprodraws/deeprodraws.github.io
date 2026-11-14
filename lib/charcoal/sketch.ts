import { smoothstep } from './noise'
import { getToothTile, rasterizeText, TILE, type CharcoalTextOptions, type CharcoalTextResult } from './text'

/**
 * A pencil under-drawing of the lettering, the way a sign painter blocks
 * letters in before filling them.
 *
 * Simply stroking the font's outline looks mechanical, because a computer
 * draws one perfect, even, closed line. A person doesn't. So this works out
 * the letter outlines, then redraws them as a hand would:
 *   - every straight edge is its own quick stroke, and it overshoots the corner
 *   - curves are drawn as separate, overlapping sweeps
 *   - no stroke lands exactly where it was aimed, or is perfectly straight
 *   - the pencil presses harder at the start of a stroke and lifts off at the end
 *   - most lines are gone over a second time, never in quite the same place
 *   - faint ruled guidelines mark the top and bottom of the letters
 */

/** A repeatable random number generator, so the sketch is identical on every visit. */
function seeded(seed: number) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Points as a flat list: x0, y0, x1, y1, ... */
type Path = number[]

/** Finds the outline of every letter shape (and every hole in one) as a closed loop of points. */
function traceLoops(mask: Uint8Array, W: number, H: number): Path[] {
  const T = 127.5
  // For each place the outline crosses a gap between two pixels, the next such place along the outline.
  const next = new Map<number, number>()
  const ids = [0, 0, 0, 0]
  const first = [false, false, false, false]
  for (let y = 0; y < H - 1; y++) {
    let i = y * W
    let tl = mask[i] > T
    let bl = mask[i + W] > T
    for (let x = 0; x < W - 1; x++, i++) {
      const tr = mask[i + 1] > T
      const br = mask[i + W + 1] > T
      if (tl !== tr || tr !== br || br !== bl) {
        // The four sides of this cell, clockwise: top, right, bottom, left.
        ids[0] = i * 2
        ids[1] = (i + 1) * 2 + 1
        ids[2] = (i + W) * 2
        ids[3] = i * 2 + 1
        first[0] = tl
        first[1] = tr
        first[2] = br
        first[3] = bl
        for (let e = 0; e < 4; e++) {
          // The outline enters through a side whose second corner is inside the letter...
          if (first[e] || !first[(e + 1) & 3]) continue
          // ...and leaves through the next side, clockwise, whose first corner is.
          for (let k = 1; k < 4; k++) {
            const f = (e + k) & 3
            if (first[f] && !first[(f + 1) & 3]) {
              next.set(ids[e], ids[f])
              break
            }
          }
        }
      }
      tl = tr
      bl = br
    }
  }

  const pointOf = (id: number, out: Path) => {
    const i = id >> 1
    const x = i % W
    const y = (i - x) / W
    const a = mask[i]
    if (id & 1) out.push(x, y + (T - a) / (mask[i + W] - a))
    else out.push(x + (T - a) / (mask[i + 1] - a), y)
  }

  const loops: Path[] = []
  while (next.size) {
    const start = next.keys().next().value as number
    const pts: Path = []
    let id = start
    while (next.has(id)) {
      pointOf(id, pts)
      const following = next.get(id)!
      next.delete(id)
      id = following
    }
    if (id === start && pts.length >= 16) loops.push(pts)
  }
  return loops
}

/** Re-spaces a closed loop so its points are an even distance apart. */
function resampleClosed(pts: Path, step: number): Path {
  const n = pts.length / 2
  const cum = [0]
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    cum.push(cum[i] + Math.hypot(pts[j * 2] - pts[i * 2], pts[j * 2 + 1] - pts[i * 2 + 1]))
  }
  const total = cum[n]
  const count = Math.max(8, Math.round(total / step))
  const out: Path = []
  let seg = 0
  for (let k = 0; k < count; k++) {
    const d = (k / count) * total
    while (seg < n - 1 && cum[seg + 1] < d) seg++
    const t = (d - cum[seg]) / (cum[seg + 1] - cum[seg] || 1)
    const a = seg
    const b = (seg + 1) % n
    out.push(pts[a * 2] + (pts[b * 2] - pts[a * 2]) * t, pts[a * 2 + 1] + (pts[b * 2 + 1] - pts[a * 2 + 1]) * t)
  }
  return out
}

/** How sharply the path turns at point i, measured between points ia and ib either side of it (radians, 0 = straight). */
function turnAt(pts: Path, ia: number, i: number, ib: number): number {
  const ax = pts[i * 2] - pts[ia * 2]
  const ay = pts[i * 2 + 1] - pts[ia * 2 + 1]
  const bx = pts[ib * 2] - pts[i * 2]
  const by = pts[ib * 2 + 1] - pts[i * 2 + 1]
  return Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by))
}

/** The sharp corners of a closed loop. */
function findCorners(pts: Path, k: number): number[] {
  const n = pts.length / 2
  if (n < k * 4) return []
  const turn = new Float32Array(n)
  for (let i = 0; i < n; i++) turn[i] = turnAt(pts, (i - k + n) % n, i, (i + k) % n)
  const corners: number[] = []
  for (let i = 0; i < n; i++) {
    if (turn[i] < 0.7) continue
    let sharpest = true
    for (let j = 1; j <= k && sharpest; j++) {
      if (turn[(i - j + n) % n] > turn[i] || turn[(i + j) % n] >= turn[i]) sharpest = false
    }
    if (sharpest) corners.push(i)
  }
  return corners
}

/** The furthest any point between a and b strays from the straight line joining them. */
function deviation(pts: Path, a: number, b: number): number {
  const ax = pts[a * 2]
  const ay = pts[a * 2 + 1]
  const dx = pts[b * 2] - ax
  const dy = pts[b * 2 + 1] - ay
  const len = Math.hypot(dx, dy) || 1
  let max = 0
  for (let i = a + 1; i < b; i++) {
    const d = Math.abs((pts[i * 2] - ax) * dy - (pts[i * 2 + 1] - ay) * dx) / len
    if (d > max) max = d
  }
  return max
}

type Mark = { line: [number, number, number, number] } | { curve: Path }

/** Breaks one run of outline (corner to corner) into the separate marks a hand would make. */
function marksFor(run: Path, fs: number, step: number): Mark[] {
  const m = run.length / 2
  if (m < 2) return []
  const whole = (m - 1) * step
  const lineOf = (a: number, b: number): Mark => ({ line: [run[a * 2], run[a * 2 + 1], run[b * 2], run[b * 2 + 1]] })
  if (deviation(run, 0, m - 1) < Math.max(fs * 0.004, whole * 0.01)) return [lineOf(0, m - 1)]

  // Mark each point as part of a straight stretch or part of a bend.
  const k = Math.max(3, Math.round((fs * 0.035) / step))
  const bent = new Uint8Array(m)
  for (let i = 0; i < m; i++) {
    const a = Math.max(0, i - k)
    const b = Math.min(m - 1, i + k)
    if (a === i || b === i) continue
    if (turnAt(run, a, i, b) > 0.08 * ((b - a) / (2 * k)) + 0.012) bent[i] = 1
  }

  const minStraight = Math.max(3, Math.round((fs * 0.08) / step))
  const overlap = Math.max(1, Math.round((fs * 0.014) / step))
  const marks: Mark[] = []
  const curveOf = (a: number, b: number) => {
    const from = Math.max(0, a - overlap)
    const to = Math.min(m - 1, b + overlap)
    if (to - from < 3) return
    // A long sweep is drawn in a few overlapping pieces, not in one go.
    const longest = Math.max(6, Math.round((fs * 0.42) / step))
    const pieces = Math.ceil((to - from) / longest)
    for (let p = 0; p < pieces; p++) {
      const s = Math.max(from, Math.round(from + ((to - from) * p) / pieces) - (p ? overlap : 0))
      const e = Math.min(to, Math.round(from + ((to - from) * (p + 1)) / pieces) + (p < pieces - 1 ? overlap : 0))
      marks.push({ curve: run.slice(s * 2, (e + 1) * 2) })
    }
  }

  let pending = 0 // start of the bend that hasn't been drawn yet
  let i = 0
  while (i < m) {
    if (bent[i]) {
      i++
      continue
    }
    let j = i
    while (j + 1 < m && !bent[j + 1]) j++
    if (j - i >= minStraight && deviation(run, i, j) < fs * 0.006) {
      if (i > pending) curveOf(pending, i)
      marks.push(lineOf(i, j))
      pending = j
    }
    i = j + 1
  }
  if (pending < m - 1) curveOf(pending, m - 1)
  return marks
}

const GRAPHITE = '58, 54, 50'
// The colour the pencil is currently drawing in, as 'r, g, b'.
let pencilColor = GRAPHITE

/** Fills a pencil stroke along a path: tapered at both ends, a little uneven in width, heavier at the start. */
function ribbon(ctx: CanvasRenderingContext2D, px: number[], py: number[], width: number, alpha: number, rand: () => number) {
  const n = px.length
  if (n < 2) return
  const lx = new Array<number>(n)
  const ly = new Array<number>(n)
  const rx = new Array<number>(n)
  const ry = new Array<number>(n)
  const phase = rand() * 6.283
  const freq = 4 + rand() * 6
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const a = Math.max(0, i - 1)
    const b = Math.min(n - 1, i + 1)
    let dx = px[b] - px[a]
    let dy = py[b] - py[a]
    const l = Math.hypot(dx, dy) || 1
    dx /= l
    dy /= l
    const w = width * 0.5 * (0.3 + 0.7 * smoothstep(0, 0.1, t)) * (0.22 + 0.78 * smoothstep(0, 0.24, 1 - t)) * (1 + 0.2 * Math.sin(t * freq + phase))
    lx[i] = px[i] - dy * w
    ly[i] = py[i] + dx * w
    rx[i] = px[i] + dy * w
    ry[i] = py[i] - dx * w
  }
  ctx.beginPath()
  ctx.moveTo(lx[0], ly[0])
  for (let i = 1; i < n; i++) ctx.lineTo(lx[i], ly[i])
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(rx[i], ry[i])
  ctx.closePath()
  const ink = (a: number) => `rgba(${pencilColor}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`
  if (Math.hypot(px[n - 1] - px[0], py[n - 1] - py[0]) > width * 4) {
    const pressure = ctx.createLinearGradient(px[0], py[0], px[n - 1], py[n - 1])
    pressure.addColorStop(0, ink(alpha * 0.85))
    pressure.addColorStop(0.12, ink(alpha))
    pressure.addColorStop(0.62, ink(alpha * (0.66 + 0.24 * rand())))
    pressure.addColorStop(1, ink(alpha * 0.3))
    ctx.fillStyle = pressure
  } else {
    ctx.fillStyle = ink(alpha * 0.8)
  }
  ctx.fill()
}

/** One quick, nearly straight stroke between two points. `loose` > 1 makes it longer and shakier. */
function drawLine(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  fs: number,
  width: number,
  alpha: number,
  rand: () => number,
  loose = 1,
) {
  const len = Math.hypot(bx - ax, by - ay)
  if (len < 1) return
  const dx = (bx - ax) / len
  const dy = (by - ay) / len
  const nx = -dy
  const ny = dx
  // Short strokes overshoot less than long, confident ones.
  const reach = Math.max(0.4, Math.min(1, 0.4 + len / (fs * 0.35))) * loose
  const over1 = fs * (-0.006 + 0.05 * Math.pow(rand(), 1.6)) * reach
  const over2 = fs * (-0.006 + 0.05 * Math.pow(rand(), 1.6)) * reach
  const miss1 = (rand() - 0.5) * fs * 0.009
  const miss2 = (rand() - 0.5) * fs * 0.009
  const x0 = ax - dx * over1 + nx * miss1
  const y0 = ay - dy * over1 + ny * miss1
  const x1 = bx + dx * over2 + nx * miss2
  const y1 = by + dy * over2 + ny * miss2
  const L = Math.hypot(x1 - x0, y1 - y0)
  // A slight bow from the arc of the wrist, plus a tremor.
  const bow = (rand() - 0.5) * 2 * Math.min(L * 0.012, fs * 0.005)
  const tremor = fs * 0.0014 * loose
  const f1 = L / (fs * 0.3)
  const f2 = L / (fs * 0.11)
  const p1 = rand()
  const p2 = rand()
  const n = Math.max(6, Math.ceil(L / (fs * 0.012)))
  const px: number[] = []
  const py: number[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const off = bow * 4 * t * (1 - t) + tremor * (Math.sin(6.283 * (t * f1 + p1)) + 0.5 * Math.sin(6.283 * (t * f2 + p2)))
    px.push(x0 + (x1 - x0) * t + nx * off)
    py.push(y0 + (y1 - y0) * t + ny * off)
  }
  ribbon(ctx, px, py, width, alpha, rand)
}

/** One sweep around a bend. */
function drawCurve(ctx: CanvasRenderingContext2D, pts: Path, fs: number, step: number, width: number, alpha: number, rand: () => number) {
  const m = pts.length / 2
  if (m < 3) return
  let xs: number[] = []
  let ys: number[] = []
  for (let i = 0; i < m; i++) {
    xs.push(pts[i * 2])
    ys.push(pts[i * 2 + 1])
  }
  // Round off the pixel-level jitter of the traced outline.
  for (let pass = 0; pass < 2; pass++) {
    const sx = xs.slice()
    const sy = ys.slice()
    for (let i = 1; i < m - 1; i++) {
      sx[i] = (xs[i - 1] + 2 * xs[i] + xs[i + 1]) / 4
      sy[i] = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4
    }
    xs = sx
    ys = sy
  }
  // Carry on a little past each end, in the direction the pencil was already moving.
  const extend = (at: number, toward: number, by: number) => {
    const dx = xs[at] - xs[toward]
    const dy = ys[at] - ys[toward]
    const l = Math.hypot(dx, dy) || 1
    return [xs[at] + (dx / l) * by, ys[at] + (dy / l) * by]
  }
  const head = extend(0, Math.min(2, m - 1), fs * (0.004 + 0.024 * rand()))
  const tail = extend(m - 1, Math.max(0, m - 3), fs * (0.004 + 0.024 * rand()))
  xs = [head[0], ...xs, tail[0]]
  ys = [head[1], ...ys, tail[1]]

  const n = xs.length
  const L = (n - 1) * step
  const shiftX = (rand() - 0.5) * fs * 0.007
  const shiftY = (rand() - 0.5) * fs * 0.007
  const tremor = fs * 0.0016
  const f1 = L / (fs * 0.3)
  const p1 = rand()
  const px: number[] = []
  const py: number[] = []
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1)
    const b = Math.min(n - 1, i + 1)
    const dx = xs[b] - xs[a]
    const dy = ys[b] - ys[a]
    const l = Math.hypot(dx, dy) || 1
    const off = tremor * Math.sin(6.283 * ((i / (n - 1)) * f1 + p1))
    px.push(xs[i] + shiftX - (dy / l) * off)
    py.push(ys[i] + shiftY + (dx / l) * off)
  }
  ribbon(ctx, px, py, width, alpha, rand)
}

/**
 * Draws the pencil under-drawing for some text. The result has exactly the same
 * size and padding as `renderCharcoalText` gives for the same options, so the
 * two can be laid on top of each other.
 */
export function renderSketchText(options: CharcoalTextOptions): CharcoalTextResult {
  const { canvas, ctx, mask, W, H, fs, dpr, pad, textW, textH, ascent, lh } = rasterizeText(options)
  ctx.clearRect(0, 0, W, H)
  const rand = seeded((options.seed ?? 1) * 7919 + 13)
  const step = Math.max(1.5, fs * 0.006)
  const width = Math.max(1.15 * dpr, fs * 0.0062)

  // Ruled guidelines for the top and bottom of each line of letters. Drawn first, and lightly.
  for (let line = 0; line < options.lines.length; line++) {
    for (const y of [pad + line * lh, pad + ascent + line * lh]) {
      const x0 = pad - fs * 0.07
      const x1 = pad + textW + fs * 0.07
      drawLine(ctx, x0, y, x1, y, fs, width * 0.85, 0.3 + 0.1 * rand(), rand, 1.5)
      if (rand() < 0.5) drawLine(ctx, x0 + fs * 0.2 * rand(), y, x1 - fs * 0.2 * rand(), y, fs, width * 0.8, 0.16 + 0.1 * rand(), rand, 1.5)
    }
  }

  // The letters themselves.
  const cornerWindow = Math.max(2, Math.round((fs * 0.02) / step))
  for (const raw of traceLoops(mask, W, H)) {
    const loop = resampleClosed(raw, step)
    const n = loop.length / 2
    const corners = findCorners(loop, cornerWindow)
    const runs: Path[] = []
    const cut = (from: number, count: number) => {
      const run: Path = []
      for (let i = 0; i <= count; i++) {
        const j = (from + i) % n
        run.push(loop[j * 2], loop[j * 2 + 1])
      }
      runs.push(run)
    }
    if (corners.length === 0) {
      // A shape with no corners, like an O: go all the way round, and a little further so the ends overlap.
      cut(Math.floor(rand() * n), n + Math.round((fs * 0.03) / step))
    } else {
      corners.forEach((c, i) => {
        const to = corners[(i + 1) % corners.length]
        cut(c, ((to - c + n) % n) || n)
      })
    }

    for (const run of runs) {
      for (const mark of marksFor(run, fs, step)) {
        // Most marks are gone over a second time, and now and then a third.
        const goes = 1 + (rand() < 0.8 ? 1 : 0) + (rand() < 0.18 ? 1 : 0)
        for (let go = 0; go < goes; go++) {
          const alpha = go === 0 ? 0.62 + 0.26 * rand() : go === 1 ? 0.3 + 0.3 * rand() : 0.2 + 0.15 * rand()
          const w = width * (go === 0 ? 1 : 0.85)
          if ('line' in mark) drawLine(ctx, mark.line[0], mark.line[1], mark.line[2], mark.line[3], fs, w, alpha, rand)
          else drawCurve(ctx, mark.curve, fs, step, w, alpha, rand)
        }
      }
    }
  }

  // Graphite catches on the paper's grain just as charcoal does, so the lines break up slightly.
  const tile = getToothTile()
  const image = ctx.getImageData(0, 0, W, H)
  const d = image.data
  const invDpr = 1 / dpr
  for (let y = 0; y < H; y++) {
    const row = (((y * invDpr) | 0) & 255) * TILE
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4 + 3
      if (!d[i]) continue
      const tooth = tile[row + (((x * invDpr) | 0) & 255)]
      d[i] = Math.min(255, d[i] * (0.5 + 0.62 * smoothstep(0.18, 0.7, tooth)))
    }
  }
  ctx.putImageData(image, 0, 0)

  return { canvas, width: W / dpr, height: H / dpr, pad: pad / dpr, textWidth: textW / dpr, textHeight: textH / dpr }
}

/**
 * A single ruled line drawn by hand, for dividing up a page. Returns a canvas
 * `widthCss` wide and 16 CSS pixels tall, with the line running along its middle.
 * `color` is 'r, g, b'.
 */
export function renderPencilRule(widthCss: number, dpr = 1, seed = 1, color = GRAPHITE): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  const W = Math.max(2, Math.round(widthCss * dpr))
  const H = Math.round(16 * dpr)
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const rand = seeded(seed * 613 + 7)
  // The wobble of a stroke is tied to lettering size; a long rule drawn freehand wanders about as much as 400px letters would.
  const fs = 400 * dpr
  const width = 1.5 * dpr
  const inset = 6 * dpr
  pencilColor = color
  drawLine(ctx, inset, H / 2, W - inset, H / 2, fs, width, 0.5 + 0.15 * rand(), rand, 0.9)
  if (rand() < 0.7) drawLine(ctx, inset + W * 0.1 * rand(), H / 2, W - inset - W * 0.25 * rand(), H / 2, fs, width * 0.85, 0.22 + 0.15 * rand(), rand, 0.9)
  pencilColor = GRAPHITE

  const tile = getToothTile()
  const image = ctx.getImageData(0, 0, W, H)
  const d = image.data
  for (let y = 0; y < H; y++) {
    const row = (((y / dpr) | 0) & 255) * TILE
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4 + 3
      if (!d[i]) continue
      d[i] = Math.min(255, d[i] * (0.5 + 0.62 * smoothstep(0.18, 0.7, tile[row + (((x / dpr) | 0) & 255)])))
    }
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}
