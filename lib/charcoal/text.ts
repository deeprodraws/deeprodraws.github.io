import { clamp01, fbm, hash2, smoothstep, vnoise } from './noise'

/**
 * Charcoal lettering.
 *
 * Instead of blurring or distorting finished text, this simulates how charcoal
 * actually lands on paper:
 *   - paper has a fine "tooth"; charcoal catches on the peaks and skips the
 *     valleys, which leaves tiny bare specks inside a stroke
 *   - heavy pressure fills the valleys, light pressure leaves more paper showing
 *   - strokes have a direction, so the coverage streaks along the hatching angle
 *   - edges are ragged, and loose dust settles in a faint halo around the mark
 */

export type CharcoalMode = 'charcoal' | 'chalk'

export interface CharcoalTextOptions {
  lines: string[]
  fontFamily: string
  /** In CSS pixels. */
  fontSize: number
  /** In em. */
  lineHeight?: number
  mode?: CharcoalMode
  dpr?: number
  seed?: number
  align?: 'left' | 'center'
}

export interface CharcoalTextResult {
  canvas: HTMLCanvasElement
  /** Canvas size in CSS pixels, including the padding on every side. */
  width: number
  height: number
  /** Padding around the text box, in CSS pixels (room for rough edges and dust). */
  pad: number
  textWidth: number
  textHeight: number
}

/** The clean letter shapes, before any texture is applied. All sizes are in device pixels. */
export interface TextRaster {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  /** Letter coverage, 0..255, one value per pixel. */
  mask: Uint8Array
  W: number
  H: number
  fs: number
  dpr: number
  pad: number
  textW: number
  textH: number
  ascent: number
  /** Distance between baselines. */
  lh: number
}

/** Draws the plain text once. The charcoal fill and the pencil sketch both start from this, so they line up exactly. */
export function rasterizeText(options: CharcoalTextOptions): TextRaster {
  const { lines, fontFamily, fontSize, lineHeight = 0.9, align = 'left' } = options
  const dpr = options.dpr ?? 1
  const fs = fontSize * dpr
  const font = `${fs}px ${fontFamily}`
  const pad = Math.ceil(fs * 0.14)

  const canvas = document.createElement('canvas')
  let ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.font = font
  const metrics = lines.map((line) => ctx.measureText(line))
  const ascent = Math.max(...metrics.map((m) => m.actualBoundingBoxAscent))
  const descent = Math.max(...metrics.map((m) => m.actualBoundingBoxDescent))
  const lh = fs * lineHeight
  const textW = Math.max(...metrics.map((m) => m.width))
  const textH = ascent + descent + (lines.length - 1) * lh
  const W = Math.ceil(textW + pad * 2)
  const H = Math.ceil(textH + pad * 2)
  canvas.width = W
  canvas.height = H

  ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.font = font
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff'
  lines.forEach((line, i) => {
    const x = pad + (align === 'center' ? (textW - metrics[i].width) / 2 : 0)
    ctx.fillText(line, x, pad + ascent + i * lh)
  })
  const src = ctx.getImageData(0, 0, W, H).data
  const mask = new Uint8Array(W * H)
  for (let i = 0; i < mask.length; i++) mask[i] = src[i * 4 + 3]
  return { canvas, ctx, mask, W, H, fs, dpr, pad, textW, textH, ascent, lh }
}

export const TILE = 256
let toothTile: Float32Array | null = null

/** A tileable paper-grain texture: small blobs with finer specks on top. */
export function getToothTile(): Float32Array {
  if (toothTile) return toothTile
  const tile = new Float32Array(TILE * TILE)
  const cells = 112 // lattice cells across the tile -> blobs a little over 2px wide
  const scale = cells / TILE
  const lattice = (ix: number, iy: number) => hash2(((ix % cells) + cells) % cells, ((iy % cells) + cells) % cells, 91)
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const gx = x * scale
      const gy = y * scale
      const x0 = Math.floor(gx)
      const y0 = Math.floor(gy)
      const fx = gx - x0
      const fy = gy - y0
      const u = fx * fx * (3 - 2 * fx)
      const v = fy * fy * (3 - 2 * fy)
      const a = lattice(x0, y0)
      const b = lattice(x0 + 1, y0)
      const c = lattice(x0, y0 + 1)
      const d = lattice(x0 + 1, y0 + 1)
      const blob = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
      tile[y * TILE + x] = clamp01(blob * 0.7 + hash2(x, y, 7) * 0.3)
    }
  }
  toothTile = tile
  return tile
}

const COLORS: Record<CharcoalMode, [number, number, number]> = {
  charcoal: [21, 19, 18],
  chalk: [240, 236, 228],
}

export function renderCharcoalText(options: CharcoalTextOptions): CharcoalTextResult {
  const { mode = 'charcoal', seed = 1 } = options
  // 1. The clean letter shapes.
  const { canvas, ctx, mask, W, H, fs, dpr, pad, textW, textH } = rasterizeText(options)

  // 2. Low-resolution fields: a blurred copy of the letters (for dust and edge
  //    falloff), a wobble for the edges, and how hard the charcoal was pressed.
  const q = 4
  const bw = Math.ceil(W / q) + 1
  const bh = Math.ceil(H / q) + 1
  let blur = new Float32Array(bw * bh)
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      let sum = 0
      let n = 0
      for (let dy = 0; dy < q; dy += 2) {
        for (let dx = 0; dx < q; dx += 2) {
          const px = bx * q + dx
          const py = by * q + dy
          if (px < W && py < H) {
            sum += mask[py * W + px]
            n++
          }
        }
      }
      blur[by * bw + bx] = n ? sum / n / 255 : 0
    }
  }
  const radius = Math.max(1, Math.round((fs * 0.03) / q))
  const scratch = new Float32Array(bw * bh)
  for (let pass = 0; pass < 2; pass++) {
    for (let by = 0; by < bh; by++) {
      for (let bx = 0; bx < bw; bx++) {
        let sum = 0
        for (let k = -radius; k <= radius; k++) sum += blur[by * bw + Math.min(bw - 1, Math.max(0, bx + k))]
        scratch[by * bw + bx] = sum / (radius * 2 + 1)
      }
    }
    for (let by = 0; by < bh; by++) {
      for (let bx = 0; bx < bw; bx++) {
        let sum = 0
        for (let k = -radius; k <= radius; k++) sum += scratch[Math.min(bh - 1, Math.max(0, by + k)) * bw + bx]
        blur[by * bw + bx] = sum / (radius * 2 + 1)
      }
    }
  }

  const warpX = new Float32Array(bw * bh)
  const warpY = new Float32Array(bw * bh)
  const press = new Float32Array(bw * bh)
  // Only a whisper of waviness in the edges. A person lettering in charcoal keeps the strokes
  // straight; what makes the edges rough is the paper's grain (the `fine` jitter below), not the
  // letters bending. More wobble than this starts to look like a distortion effect.
  const wobble = fs * 0.0022
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      const cx = (bx * q) / dpr
      const cy = (by * q) / dpr
      const i = by * bw + bx
      warpX[i] = (fbm(cx * 0.018, cy * 0.018, 3, seed + 11) - 0.5) * 2 * wobble
      warpY[i] = (fbm(cx * 0.018, cy * 0.018, 3, seed + 23) - 0.5) * 2 * wobble
      press[i] = clamp01(0.64 + (fbm(cx * 0.0075, cy * 0.0075, 3, seed + 37) - 0.5) * 1.35)
    }
  }

  // 3. Lay the charcoal down, pixel by pixel.
  const tile = getToothTile()
  const out = ctx.createImageData(W, H)
  const o = out.data
  const [cr, cg, cb] = COLORS[mode]
  const hatch = -1.12 // hatching angle in radians (strokes lean like a right-hander's shading)
  const ca = Math.cos(hatch)
  const sa = Math.sin(hatch)
  const fine = 1.5 * dpr
  const invDpr = 1 / dpr
  const invQ = 1 / q

  for (let y = 0; y < H; y++) {
    const gy = y * invQ
    const y0 = gy | 0
    const ty = gy - y0
    const r0 = y0 * bw
    const r1 = Math.min(y0 + 1, bh - 1) * bw
    const tyi = ((y * invDpr) | 0) & 255
    for (let x = 0; x < W; x++) {
      const gx = x * invQ
      const x0 = gx | 0
      const tx = gx - x0
      const x1 = Math.min(x0 + 1, bw - 1)
      const w00 = (1 - tx) * (1 - ty)
      const w10 = tx * (1 - ty)
      const w01 = (1 - tx) * ty
      const w11 = tx * ty
      const b = blur[r0 + x0] * w00 + blur[r0 + x1] * w10 + blur[r1 + x0] * w01 + blur[r1 + x1] * w11
      if (b < 0.004) continue

      const txi = ((x * invDpr) | 0) & 255
      const tooth = tile[tyi * TILE + txi]
      const tooth2 = tile[((tyi + 97) & 255) * TILE + ((txi + 41) & 255)]

      // Ragged edges: read the letter shape from a slightly wobbled position.
      const sx = x + (warpX[r0 + x0] * w00 + warpX[r0 + x1] * w10 + warpX[r1 + x0] * w01 + warpX[r1 + x1] * w11) + (tooth - 0.5) * fine
      const sy = y + (warpY[r0 + x0] * w00 + warpY[r0 + x1] * w10 + warpY[r1 + x0] * w01 + warpY[r1 + x1] * w11) + (tooth2 - 0.5) * fine
      let m = 0
      if (sx >= 0 && sy >= 0 && sx < W - 1 && sy < H - 1) {
        const mx = sx | 0
        const my = sy | 0
        const fx = sx - mx
        const fy = sy - my
        const mi = my * W + mx
        m = (mask[mi] * (1 - fx) * (1 - fy) + mask[mi + 1] * fx * (1 - fy) + mask[mi + W] * (1 - fx) * fy + mask[mi + W + 1] * fx * fy) / 255
      }

      const p = press[r0 + x0] * w00 + press[r0 + x1] * w10 + press[r1 + x0] * w01 + press[r1 + x1] * w11

      // Streaks along the hatching direction.
      const cx = x * invDpr
      const cy = y * invDpr
      const su = cx * ca + cy * sa
      const sv = -cx * sa + cy * ca
      const streak = vnoise(su * 0.42, sv * 0.014, seed + 5)

      let alpha = 0
      if (m > 0.002) {
        const grain = tooth * 0.6 + streak * 0.4
        const inside = smoothstep(0.3, 0.85, b)
        // Deep inside a heavily pressed letter nearly every pixel catches
        // charcoal; near edges and in lighter passes the paper shows through.
        const threshold = 0.64 - (0.34 * p + 0.16) * inside
        const floor = 0.14 + 0.2 * p * inside
        const cover = smoothstep(threshold - 0.11, threshold + 0.11, grain)
        alpha = m * (floor + (1 - floor) * cover) * (0.84 + 0.16 * p)
      }
      // Loose dust just outside the mark.
      alpha += b * (1 - m) * 0.2 * smoothstep(0.42, 0.8, tooth * 0.55 + streak * 0.45)

      if (alpha <= 0.004) continue
      const oi = (y * W + x) * 4
      o[oi] = cr
      o[oi + 1] = cg
      o[oi + 2] = cb
      o[oi + 3] = alpha >= 1 ? 255 : (alpha * 255) | 0
    }
  }
  ctx.putImageData(out, 0, 0)

  return {
    canvas,
    width: W / dpr,
    height: H / dpr,
    pad: pad / dpr,
    textWidth: textW / dpr,
    textHeight: textH / dpr,
  }
}

/**
 * A band where charcoal has been smudged from bare paper into solid black,
 * used to blend a paper section into a dark one.
 */
export function renderSmudgeEdge(widthCss: number, heightCss: number, seed = 3): HTMLCanvasElement {
  const scale = 0.5
  const W = Math.max(2, Math.round(widthCss * scale))
  const H = Math.max(2, Math.round(heightCss * scale))
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const out = ctx.createImageData(W, H)
  const o = out.data
  const tile = getToothTile()
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1)
    for (let x = 0; x < W; x++) {
      const cx = x / scale
      const cy = y / scale
      // Broad, soft drags of a hand through the charcoal, with finer streaks inside them.
      const drag = fbm(cx * 0.0045, cy * 0.0016, 3, seed)
      const streaks = fbm(cx * 0.016, cy * 0.003, 2, seed + 13)
      const tooth = tile[(y & 255) * TILE + (x & 255)]
      const level = t * 1.5 - 0.32 + (drag - 0.5) * 1.05 + (streaks - 0.5) * 0.14
      const body = smoothstep(0.05, 0.95, level)
      const grainy = body * (0.6 + 0.4 * smoothstep(0.3 - body * 0.3, 0.8 - body * 0.6, tooth))
      // Solid black by the bottom edge so it joins the dark section without a line.
      const alpha = clamp01(Math.max(grainy, smoothstep(0.66, 0.94, t)))
      const i = (y * W + x) * 4
      o[i] = 11
      o[i + 1] = 11
      o[i + 2] = 11
      o[i + 3] = (alpha * 255) | 0
    }
  }
  ctx.putImageData(out, 0, 0)
  return canvas
}
