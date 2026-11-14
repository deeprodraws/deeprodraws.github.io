import { hash2 } from './noise'
import { getToothTile, TILE } from './text'

export const PAPER_COLOR = '#ece7dd'

let grainTile: HTMLCanvasElement | null = null

/** A small repeating tile of warm paper grain. */
function getGrainTile(): HTMLCanvasElement {
  if (grainTile) return grainTile
  const tooth = getToothTile()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = TILE
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(TILE, TILE)
  for (let i = 0; i < TILE * TILE; i++) {
    image.data[i * 4] = 77
    image.data[i * 4 + 1] = 66
    image.data[i * 4 + 2] = 51
    // Mostly fine, pixel-sized speckle, with a little of the softer, blobbier tooth mixed in.
    const speck = hash2(i % TILE, (i / TILE) | 0, 19) * 0.65 + tooth[i] * 0.35
    image.data[i * 4 + 3] = Math.max(0, 0.11 + (speck - 0.5) * 0.2) * 255
  }
  ctx.putImageData(image, 0, 0)
  grainTile = canvas
  return canvas
}

/** Fills the whole canvas with a soft elliptical gradient, like CSS `radial-gradient(rx ry at cx cy, ...)`. */
function ellipse(ctx: CanvasRenderingContext2D, W: number, H: number, cx: number, cy: number, rx: number, ry: number, stops: [number, string][]) {
  // A circular gradient, squashed vertically into an ellipse. (Sizes stay in pixels:
  // a gradient one unit wide stretched up to full size leaves a speck at its centre.)
  const squash = ry / rx
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(1, squash)
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
  for (const [at, color] of stops) gradient.addColorStop(at, color)
  ctx.fillStyle = gradient
  ctx.fillRect(-cx, -cy / squash, W, H / squash)
  ctx.restore()
}

/**
 * Paints a sheet of drawing paper under a desk lamp onto a canvas.
 *
 * The hero is painted this way, rather than with CSS backgrounds, so that the
 * very same pixels can be handed to the 3D scene when the sheet is flipped
 * over. That is what makes the switch from flat page to 3D page invisible.
 */
export function paintPaperSheet(canvas: HTMLCanvasElement, widthCss: number, heightCss: number, pixelRatio: number, fadeBottom = false) {
  const W = Math.max(2, Math.round(widthCss * pixelRatio))
  const H = Math.max(2, Math.round(heightCss * pixelRatio))
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = PAPER_COLOR
  ctx.fillRect(0, 0, W, H)

  // Lamp light: a bright pool up and to the left, falling away toward the edges.
  const light = document.createElement('canvas')
  light.width = W
  light.height = H
  const lctx = light.getContext('2d')!
  ellipse(lctx, W, H, W * 0.3, H * 0.28, W * 0.85, H * 0.7, [
    [0, 'rgba(255,255,255,0.55)'],
    [0.62, 'rgba(255,255,255,0)'],
  ])
  ellipse(lctx, W, H, W * 0.5, H * 0.5, W * 1.3, H * 1.05, [
    [0.52, 'rgba(64,46,22,0)'],
    [1, 'rgba(64,46,22,0.2)'],
  ])
  if (fadeBottom) {
    // When the sheet simply runs on into the next section, the lighting must not end in a hard line.
    const fade = lctx.createLinearGradient(0, 0, 0, H)
    fade.addColorStop(0, '#000')
    fade.addColorStop(0.55, '#000')
    fade.addColorStop(1, 'rgba(0,0,0,0)')
    lctx.globalCompositeOperation = 'destination-in'
    lctx.fillStyle = fade
    lctx.fillRect(0, 0, W, H)
  }
  ctx.drawImage(light, 0, 0)

  // Grain goes on last, so it also hides any banding in the soft lighting.
  ctx.save()
  ctx.scale(pixelRatio, pixelRatio)
  ctx.fillStyle = ctx.createPattern(getGrainTile(), 'repeat')!
  ctx.fillRect(0, 0, widthCss + 1, heightCss + 1)
  ctx.restore()
}
