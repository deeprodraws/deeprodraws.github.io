import * as THREE from 'three'
import { fbm, hash2, smoothstep, vnoise } from '@/lib/charcoal/noise'

/**
 * Procedural vine-charcoal sticks: no model files, everything is generated.
 * A stick is a cylinder that has been bent, fluted along its length like burnt
 * wood grain, and snapped at the ends, with matching surface textures.
 */

export interface CharcoalMaps {
  map: THREE.CanvasTexture
  normalMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
}

/** Colour, surface relief and roughness textures. U wraps around the stick, V runs along it. */
export function makeCharcoalMaps(seed = 1): CharcoalMaps {
  const W = 512
  const H = 1024
  const height = new Float32Array(W * H)
  const cracksField = new Float32Array(W * H)
  const hairlines = Array.from({ length: 7 }, (_, k) => ({
    v: 0.08 + hash2(k, 5, seed) * 0.84,
    u: hash2(k, 6, seed),
    span: 0.08 + hash2(k, 7, seed) * 0.2,
  }))

  for (let y = 0; y < H; y++) {
    const v = y / H
    for (let x = 0; x < W; x++) {
      const u = x / W
      // Fibres of the burnt wood: fine around the stick, long along it.
      const fibres = fbm(u * 44, v * 6, 3, seed, 44)
      // Lengthwise splits that run most of the way down the stick.
      const split = vnoise(u * 12, v * 0.7, seed + 3, 12)
      const cracks = Math.pow(1 - Math.abs(2 * split - 1), 11)
      // A few hairline breaks across the grain, each only part of the way round.
      let cross = 0
      for (let k = 0; k < hairlines.length; k++) {
        const h = hairlines[k]
        let du = u - h.u
        du -= Math.round(du)
        if (Math.abs(du) > h.span) continue
        const wobble = (vnoise(u * 30, k * 7.3, seed + 60, 30) - 0.5) * 0.012
        const d = Math.abs(v - h.v - wobble)
        cross = Math.max(cross, smoothstep(0.0028, 0.0006, d) * smoothstep(h.span, h.span * 0.6, Math.abs(du)))
      }
      const grain = vnoise(u * 220, v * 440, seed + 5, 220)
      const i = y * W + x
      cracksField[i] = Math.min(1, cracks + cross)
      height[i] = 0.55 + (fibres - 0.5) * 0.5 - cracks * 0.55 - cross * 0.5 + (grain - 0.5) * 0.16
    }
  }

  const make = () => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    return c
  }
  const colorCanvas = make()
  const normalCanvas = make()
  const roughCanvas = make()
  const cctx = colorCanvas.getContext('2d')!
  const nctx = normalCanvas.getContext('2d')!
  const rctx = roughCanvas.getContext('2d')!
  const cimg = cctx.createImageData(W, H)
  const nimg = nctx.createImageData(W, H)
  const rimg = rctx.createImageData(W, H)
  const strength = 5.5

  for (let y = 0; y < H; y++) {
    const v = y / H
    for (let x = 0; x < W; x++) {
      const u = x / W
      const i = y * W + x
      const o = i * 4
      const xl = (x + W - 1) % W
      const xr = (x + 1) % W
      const yu = Math.max(0, y - 1)
      const yd = Math.min(H - 1, y + 1)
      const dx = (height[y * W + xr] - height[y * W + xl]) * strength
      const dy = (height[yd * W + x] - height[yu * W + x]) * strength
      const len = Math.hypot(dx, dy, 1)
      nimg.data[o] = ((-dx / len) * 0.5 + 0.5) * 255
      nimg.data[o + 1] = ((-dy / len) * 0.5 + 0.5) * 255
      nimg.data[o + 2] = (1 / len) * 0.5 * 255 + 127
      nimg.data[o + 3] = 255

      // Charcoal isn't pure black: ashy grey blooms and darker splits.
      const ash = fbm(u * 6, v * 5, 3, seed + 40, 6)
      const tone = 15 + (height[i] - 0.5) * 16 + smoothstep(0.55, 0.85, ash) * 9 - cracksField[i] * 9
      const c = Math.max(4, Math.min(44, tone))
      cimg.data[o] = c
      cimg.data[o + 1] = c
      cimg.data[o + 2] = c + 2
      cimg.data[o + 3] = 255

      // Mostly matte, with tiny crystalline glints that catch the light.
      const glint = hash2(x >> 1, y >> 1, seed + 77) > 0.955 ? 1 : 0
      const rough = 0.8 - glint * 0.4 - smoothstep(0.6, 0.9, ash) * 0.1 + cracksField[i] * 0.2
      const r = Math.max(0, Math.min(1, rough)) * 255
      rimg.data[o] = r
      rimg.data[o + 1] = r
      rimg.data[o + 2] = r
      rimg.data[o + 3] = 255
    }
  }
  cctx.putImageData(cimg, 0, 0)
  nctx.putImageData(nimg, 0, 0)
  rctx.putImageData(rimg, 0, 0)

  const finish = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    tex.anisotropy = 8
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }
  return {
    map: finish(colorCanvas, true),
    normalMap: finish(normalCanvas, false),
    roughnessMap: finish(roughCanvas, false),
  }
}

export interface StickShape {
  /** Length along the stick; the model is built around a length of 1 for full sticks. */
  length?: number
  radius?: number
  seed?: number
  /** How much the stick curves, as a fraction of its length. */
  bend?: number
  /** How violently the ends are snapped (0 = clean cut). */
  snap?: number
  /** Narrow the lower end, like a stick worn down by drawing. */
  wornTip?: boolean
}

/** The stick runs along Y. Its drawing tip is the lower end (y = -length / 2). */
export function makeStickGeometry(shape: StickShape = {}): THREE.BufferGeometry {
  const { length = 1, radius = 0.042, seed = 1, bend = 0.018, snap = 1, wornTip = false } = shape
  const radial = 44
  const rows = Math.max(12, Math.round(72 * Math.min(1, length + 0.25)))
  const geo = new THREE.CylinderGeometry(radius, radius, length, radial, rows, false)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const sideCount = (radial + 1) * (rows + 1)
  const phase1 = hash2(seed, 1) * Math.PI * 2
  const phase2 = hash2(seed, 2) * Math.PI * 2
  const bendPhase = hash2(seed, 3) * Math.PI
  const tiltTopX = hash2(seed, 4) - 0.5
  const tiltTopZ = hash2(seed, 5) - 0.5
  const tiltBotX = hash2(seed, 6) - 0.5
  const tiltBotZ = hash2(seed, 7) - 0.5

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    const theta = Math.atan2(z, x)
    const around = theta / (Math.PI * 2) + 0.5
    const along = y / length + 0.5

    // Cross-section: not quite round, with flutes running the length of the stick.
    let profile = 1 + 0.035 * Math.cos(2 * theta + phase1) + 0.02 * Math.cos(3 * theta + phase2)
    profile += (fbm(around * 18, along * 1.2 * length, 3, seed, 18) - 0.5) * 0.1
    profile += (fbm(around * 5, along * 4 * length, 2, seed + 7, 5) - 0.5) * 0.09
    profile *= 1 - 0.08 * along
    if (wornTip) profile *= 0.62 + 0.38 * smoothstep(0, 0.07 / length, along)

    const k = r > 1e-6 ? profile : 1
    let nx = x * k
    let nz = z * k
    let ny = y

    // Snapped ends: charcoal breaks fairly cleanly, on a slight angle, leaving a rough granular face.
    const rough = (fbm((x / radius) * 2.3 + 9, (z / radius) * 2.3 + 4, 3, seed + 31) - 0.5) * radius * 0.75
    const topBreak = ((x * tiltTopX + z * tiltTopZ) * 0.75 + rough) * snap
    const botBreak = ((x * tiltBotX + z * tiltBotZ) * 0.75 + rough) * snap
    const topAmt = i < sideCount ? smoothstep(1 - 0.03 / length, 1, along) : y > 0 ? 1 : 0
    const botAmt = i < sideCount ? smoothstep(0.03 / length, 0, along) : y < 0 ? 1 : 0
    ny += topBreak * topAmt
    ny -= botBreak * botAmt * (wornTip ? 0.4 : 1)

    // A gentle curve, like a twig.
    const curve = Math.sin(along * Math.PI * 0.9 + bendPhase) * bend * length
    nx += curve
    nz += Math.sin(along * Math.PI * 1.3 + bendPhase * 2) * bend * 0.6 * length

    pos.setXYZ(i, nx, ny, nz)
  }

  geo.computeVertexNormals()
  // Hide the seam where the cylinder's first and last columns meet.
  const normal = geo.attributes.normal as THREE.BufferAttribute
  for (let row = 0; row <= rows; row++) {
    const a = row * (radial + 1)
    const b = a + radial
    const ax = normal.getX(a) + normal.getX(b)
    const ay = normal.getY(a) + normal.getY(b)
    const az = normal.getZ(a) + normal.getZ(b)
    const l = Math.hypot(ax, ay, az) || 1
    normal.setXYZ(a, ax / l, ay / l, az / l)
    normal.setXYZ(b, ax / l, ay / l, az / l)
  }
  normal.needsUpdate = true
  return geo
}

export function makeCharcoalMaterial(maps: CharcoalMaps): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: maps.roughnessMap,
    roughness: 1,
    metalness: 0,
    // A soft grey sheen at glancing angles, the dusty bloom charcoal has.
    sheen: 0.3,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0x70737b),
    envMapIntensity: 0.4,
  })
}
