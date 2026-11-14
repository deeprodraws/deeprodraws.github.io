'use client'

import { useEffect, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { clamp01, smoothstep } from '@/lib/charcoal/noise'
import { creaseAt, type Crease } from '@/lib/charcoal/peel'
import { makeCharcoalMaps, makeCharcoalMaterial, makeStickGeometry } from './charcoalModels'
import type { SceneState } from './stage-state'

const FOV = 30
const CAM_Z = 10
const UP = new THREE.Vector3(0, 1, 0)
const DUST = 420
const MAX_CHUNKS = 8
// The 3D layer is drawn at the screen's full sharpness only up to this many pixels. Beyond that
// (big or very sharp screens) it is drawn slightly softer, which costs far less to draw.
const PIXEL_BUDGET = 1_900_000
// How far through a piece's fall it touches the page; the rest is the bounce as it settles.
const TOUCHDOWN = 0.62

// The curling page is a grid of points that gets bent each frame.
const PAGE_COLS = 40
const PAGE_ROWS = 90

// The colours of each kind of sheet: its drawn side, and its back.
const SHEET_COLORS = {
  paper: { front: 0xe3ded3, back: 0xdcd5c7 },
  dark: { front: 0x0b0b0b, back: 0x2c2a27 },
}

type Pose = { pos: THREE.Vector3; quat: THREE.Quaternion }

/**
 * A fixed, see-through 3D layer over the page. Objects are placed from the
 * positions of marker elements in the page (`data-anchor`, `data-chunk`), so
 * they stay glued to the "paper" as it scrolls.
 */
export default function CharcoalScene({ state, reduced }: { state: MutableRefObject<SceneState>; reduced: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    } catch {
      canvas.style.display = 'none' // No WebGL: the page still works without the 3D layer.
      return
    }
    renderer.setClearColor(0x000000, 0)
    renderer.shadowMap.enabled = true
    // Soft-edged shadows, using the cheaper of the two soft methods: shadows are worked out for
    // every pixel of the screen, so this is one of the bigger costs of the 3D layer.
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60)
    camera.position.set(0, 0, CAM_Z)

    const pmrem = new THREE.PMREMGenerator(renderer)
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = envTexture
    scene.environmentIntensity = 0.5

    // Light from the upper left, like a desk lamp, so shadows fall down and to the right.
    const key = new THREE.DirectionalLight(0xfff4e6, 3.1)
    key.position.set(-4.5, 5.5, 7)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.bias = -0.0006
    key.shadow.normalBias = 0.02
    key.shadow.radius = 2.4
    scene.add(key, key.target)
    const rim = new THREE.DirectionalLight(0xcfd8ff, 1.3)
    rim.position.set(6, -2, 3)
    scene.add(rim)
    scene.add(new THREE.AmbientLight(0xffffff, 0.45))

    // An invisible sheet that only shows the shadows falling on the page.
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: 0x1a120a, opacity: 0.34 }))
    ground.receiveShadow = true
    ground.position.z = 0.004
    scene.add(ground)

    // The part of a sheet that has been peeled off the page: the roll, and the flap folded back
    // over the top of it. The part still lying flat is the ordinary web page, cut off at the crease.
    const pageGeo = new THREE.PlaneGeometry(1, 1, PAGE_COLS, PAGE_ROWS)
    const pagePos = pageGeo.attributes.position as THREE.BufferAttribute
    const pageNormal = pageGeo.attributes.normal as THREE.BufferAttribute
    const pageUv = pageGeo.attributes.uv as THREE.BufferAttribute
    const pagePast = new THREE.BufferAttribute(new Float32Array(pagePos.count), 1)
    pageGeo.setAttribute('aPast', pagePast)
    const sheetCanvas = document.createElement('canvas')
    const sheetTexture = new THREE.CanvasTexture(sheetCanvas)
    sheetTexture.colorSpace = THREE.SRGBColorSpace
    sheetTexture.generateMipmaps = false
    sheetTexture.minFilter = THREE.LinearFilter
    sheetTexture.magFilter = THREE.LinearFilter
    const pageMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: sheetTexture },
        uUseMap: { value: 0 },
        uFront: { value: new THREE.Color(SHEET_COLORS.paper.front) },
        uBack: { value: new THREE.Color(SHEET_COLORS.paper.back) },
        uSize: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: `
        attribute float aPast;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying float vPast;
        void main() {
          vUv = uv;
          vNormal = normal;
          vPast = aPast;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uUseMap;
        uniform vec3 uFront;
        uniform vec3 uBack;
        uniform vec2 uSize;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying float vPast;
        void main() {
          // Only the peeled part is drawn here; the flat part is the web page itself.
          if (vPast <= 0.0) discard;
          vec3 n = normalize(vNormal);
          vec3 light = normalize(vec3(-0.45, 0.55, 0.7));
          vec2 cell = floor(vUv * uSize / 2.0);
          float speck = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          float grain = 0.972 + 0.045 * speck;
          vec3 drawn = texture2D(uMap, vUv).rgb;
          vec3 color;
          if (gl_FrontFacing) {
            // The drawn side, where it starts to lift. Lying flat it matches the web page exactly.
            vec3 front = mix(uFront * grain, drawn, uUseMap);
            color = front * clamp(dot(n, light) / light.z, 0.5, 1.1);
          } else {
            // The back of the sheet: bare paper, shaded round the curl. On the hero, the
            // heavy charcoal on the other side just barely shows through.
            float lit = dot(-n, light) / light.z;
            float shade = 0.5 + 0.5 * smoothstep(-1.0, 1.0, lit);
            float ghost = 1.0 - uUseMap * 0.07 * (1.0 - dot(drawn, vec3(0.3333)));
            color = uBack * shade * ghost * grain;
          }
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
    })
    const page = new THREE.Mesh(pageGeo, pageMat)
    page.castShadow = true
    page.frustumCulled = false
    page.visible = false
    scene.add(page)
    let hasSnapshot = false
    let snapshotBuilt = -1

    const maps = makeCharcoalMaps(4)
    const material = makeCharcoalMaterial(maps)
    const STICK_RADIUS = 0.042

    const stick = new THREE.Mesh(makeStickGeometry({ seed: 3, wornTip: true, radius: STICK_RADIUS }), material)
    stick.castShadow = true
    stick.receiveShadow = true
    stick.visible = false
    scene.add(stick)

    // Broken pieces of willow charcoal that drop onto a sheet once it is uncovered. Each marker
    // in the page (`data-chunk`) gets one, made the first time the marker is seen. There are six
    // shapes, from stubby ends to most of a stick; a marker can pick one with data-chunk="0" to "5",
    // and change its size with data-size.
    const chunkShapes = [
      { length: 0.34, radius: 0.046, seed: 11, snap: 1.3, bend: 0.01 },
      { length: 0.2, radius: 0.04, seed: 23, snap: 1.6, bend: 0 },
      { length: 0.52, radius: 0.036, seed: 31, snap: 1.2, bend: 0.03 },
      { length: 0.27, radius: 0.05, seed: 59, snap: 1.7, bend: 0.005 },
      { length: 0.44, radius: 0.04, seed: 47, snap: 1.4, bend: 0.02 },
      { length: 0.66, radius: 0.034, seed: 71, snap: 1.1, bend: 0.035 },
    ]
    const chunkGeos = chunkShapes.map((shape) => makeStickGeometry(shape))
    type Prop = {
      object: THREE.Mesh
      /** How far its middle sits above the paper when lying down, as a fraction of its size. */
      rest: number
      /** Half its length, as a fraction of its size. */
      half: number
      /** Its size next to the stick that draws the headline (1 = true to scale). */
      size: number
      sheet: Element | null
      /** How far through its fall it is drawn (0 = not yet in view, 1 = lying on the page). */
      shown: number
      /** True once it has landed. It then stays put until its spot is covered again or scrolls away. */
      settled: boolean
    }
    const props = new Map<HTMLElement, Prop>()
    const makeProp = (el: HTMLElement, n: number): Prop => {
      const picked = Number(el.dataset.chunk)
      const shape = (el.dataset.chunk && picked >= 0 && picked < chunkShapes.length ? picked : n) % chunkShapes.length
      const mesh = new THREE.Mesh(chunkGeos[shape], material)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.visible = false
      scene.add(mesh)
      return {
        object: mesh,
        rest: chunkShapes[shape].radius * 0.9,
        half: chunkShapes[shape].length / 2,
        size: Number(el.dataset.size) || 1,
        sheet: el.closest('[data-sheet]'),
        shown: 0,
        settled: false,
      }
    }
    let markersAge = 1e9
    // The height a sheet is held at on screen. On phones this is a little taller than the visible screen.
    let screenPx = 0

    // Charcoal dust thrown off the tip while it draws.
    const dustPos = new Float32Array(DUST * 3)
    const dustVel = new Float32Array(DUST * 3)
    const dustAlpha = new Float32Array(DUST)
    const dustSize = new Float32Array(DUST)
    const dustLife = new Float32Array(DUST)
    const dustMax = new Float32Array(DUST)
    const dustGeo = new THREE.BufferGeometry()
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
    dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dustAlpha, 1))
    dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1))
    const dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uScale: { value: 1 } },
      vertexShader: `
        attribute float aAlpha;
        attribute float aSize;
        uniform float uScale;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = max(1.0, aSize * uScale);
        }`,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.12, d) * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(0.075, 0.068, 0.062, a);
        }`,
    })
    const dust = new THREE.Points(dustGeo, dustMat)
    dust.frustumCulled = false
    scene.add(dust)
    let dustCursor = 0

    let vw = 1
    let vh = 1
    let viewW = 1
    let viewH = 1
    let unit = 1 // length of the main stick in world units
    // Drops below 1 if this computer turns out to be struggling to draw the 3D layer (see the end of `frame`).
    let quality = 1
    // The scene is only redrawn when something has changed. These remember what it looked like last time.
    let forceFrames = 90
    let quietFrames = 0
    let slowFrames = 0
    let animating = false
    let lastScrollY = -1
    let lastScrollAt = 0
    let lastHeroP = -1
    let lastDrawP = -1
    let lastPeelP = -1

    const resize = () => {
      // The canvas's own size, which leaves out the scrollbar, so 3D positions line up with the page exactly.
      vw = canvas.clientWidth || window.innerWidth
      vh = canvas.clientHeight || window.innerHeight
      snapshotBuilt = -1
      markersAge = 1e9
      const sharpest = Math.min(window.devicePixelRatio || 1, 2)
      renderer.setPixelRatio(Math.max(0.6, Math.min(sharpest, Math.max(1, Math.sqrt(PIXEL_BUDGET / (vw * vh)))) * quality))
      forceFrames = 90
      renderer.setSize(vw, vh, false)
      camera.aspect = vw / vh
      camera.updateProjectionMatrix()
      viewH = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2))
      viewW = viewH * camera.aspect
      unit = Math.min(viewH * 0.4, viewW * 0.52)
      const reach = Math.max(viewW, viewH) * 0.85
      const sc = key.shadow.camera
      sc.left = -reach
      sc.right = reach
      sc.top = reach
      sc.bottom = -reach
      sc.near = 0.5
      sc.far = 40
      sc.updateProjectionMatrix()
      dustMat.uniforms.uScale.value = renderer.domElement.height / viewH
    }
    resize()
    window.addEventListener('resize', resize)

    const toWorld = (px: number, py: number, z = 0) => new THREE.Vector3((px / vw - 0.5) * viewW, (0.5 - py / vh) * viewH, z)

    const anchor = (name: string) => {
      const el = document.querySelector<HTMLElement>(`[data-anchor="${name}"]`)
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, angle: Number(el.dataset.angle ?? 0), angleEnd: Number(el.dataset.angleEnd ?? el.dataset.angle ?? 0) }
    }

    /** Lying flat on the paper, pointing along `angleDeg`. */
    const lying = (px: number, py: number, angleDeg: number, radiusWorld: number, roll = 0): Pose => {
      const a = THREE.MathUtils.degToRad(angleDeg)
      const quat = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(Math.cos(a), Math.sin(a), 0))
      quat.multiply(new THREE.Quaternion().setFromAxisAngle(UP, roll))
      return { pos: toWorld(px, py, radiusWorld * 0.9), quat }
    }

    const mix = (a: Pose, b: Pose, t: number): Pose => ({ pos: a.pos.clone().lerp(b.pos, t), quat: a.quat.clone().slerp(b.quat, t) })

    /** Copies the hero sheet as it appears on screen (paper, lighting and finished headline) onto the curling paper. */
    const buildSnapshot = () => {
      const paper = document.querySelector<HTMLCanvasElement>('canvas[data-sheet-bg]')
      const heading = document.querySelector<HTMLCanvasElement>('canvas[data-hero-heading]')
      if (!paper || paper.width < 4 || !heading || heading.width < 4) return false
      const pr = renderer.getPixelRatio()
      const w = Math.max(2, Math.round(vw * pr))
      const h = Math.max(2, Math.round(vh * pr))
      sheetCanvas.width = w
      sheetCanvas.height = h
      const c = sheetCanvas.getContext('2d')!
      c.fillStyle = '#ece7dd'
      c.fillRect(0, 0, w, h)
      for (const layer of [paper, heading]) {
        const r = layer.getBoundingClientRect()
        c.drawImage(layer, r.left * pr, r.top * pr, r.width * pr, r.height * pr)
      }
      sheetTexture.dispose() // the size may have changed, so start the GPU copy afresh
      sheetTexture.needsUpdate = true
      hasSnapshot = true
      return true
    }

    /** Bends the page for a point `p` (0..1) through the peel. See lib/charcoal/peel.ts. */
    const curlPage = (p: number) => {
      const crease = creaseAt(p, vw, vh)
      const scale = viewH / vh // pixels to 3D units
      const { nx, ny } = crease
      const d = crease.d * scale
      const radius = crease.radius * scale
      for (let i = 0; i < pagePos.count; i++) {
        const x = (pageUv.getX(i) - 0.5) * viewW
        const y = (pageUv.getY(i) - 0.5) * viewH
        const past = x * nx + y * ny - d // how far this point is beyond the crease
        pagePast.setX(i, past)
        if (past <= 0) {
          pagePos.setXYZ(i, x, y, 0)
          pageNormal.setXYZ(i, 0, 0, 1)
          continue
        }
        const angle = past / radius
        if (angle < Math.PI) {
          // On the roll itself.
          const along = radius * Math.sin(angle) - past
          const sin = Math.sin(angle)
          pagePos.setXYZ(i, x + nx * along, y + ny * along, radius * (1 - Math.cos(angle)))
          pageNormal.setXYZ(i, -nx * sin, -ny * sin, Math.cos(angle))
        } else {
          // Already over the top of the roll: lying flat, face down, above the rest of the sheet.
          const along = -(past - Math.PI * radius) - past
          pagePos.setXYZ(i, x + nx * along, y + ny * along, radius * 2)
          pageNormal.setXYZ(i, 0, 0, -1)
        }
      }
      pagePos.needsUpdate = true
      pageNormal.needsUpdate = true
      pagePast.needsUpdate = true
    }

    const clock = new THREE.Clock()
    let lastTip = new THREE.Vector3()
    let hadTip = false
    let lastRestY: number | null = null
    let raf = 0
    let running = true

    const frame = () => {
      if (!running) return
      raf = requestAnimationFrame(frame)
      const elapsed = clock.getDelta()
      const dt = Math.min(elapsed, 0.05)
      const now = clock.elapsedTime
      const s = state.current
      const hp = reduced ? 1 : s.heroP

      // Nothing in the scene moves by itself for long: everything follows the scrolling. So if
      // the page hasn't scrolled, nothing is mid-fall and no dust is in the air, there is nothing
      // new to draw, and the last picture is simply left on screen. (It is still redrawn about
      // once a second, in case something on the page shifted, such as a picture finishing loading.)
      const scrollY = window.scrollY
      if (scrollY !== lastScrollY) {
        lastScrollY = scrollY
        lastScrollAt = now
      }
      quietFrames++
      const changed =
        now - lastScrollAt < 0.6 || animating || forceFrames > 0 || quietFrames >= 50 || hp !== lastHeroP || s.drawP !== lastDrawP || (s.peel.active ? s.peel.p : -1) !== lastPeelP
      if (!changed) return
      quietFrames = 0
      if (forceFrames > 0) forceFrames--
      lastHeroP = hp
      lastDrawP = s.drawP
      lastPeelP = s.peel.active ? s.peel.p : -1
      animating = false

      // --- The main stick: resting, picked up, shading the headline, lifted away.
      const rest = anchor('stick-rest')
      if (!rest) {
        stick.visible = false
        hadTip = false
      } else {
        stick.scale.setScalar(unit)
        // Dust lies on the paper, so it has to scroll away with the page.
        if (lastRestY !== null && rest.y !== lastRestY) {
          const shift = ((rest.y - lastRestY) / vh) * viewH
          for (let i = 0; i < DUST; i++) dustPos[i * 3 + 1] -= shift
        }
        lastRestY = rest.y
        const radiusWorld = STICK_RADIUS * unit
        const restStart = lying(rest.x, rest.y, rest.angle, radiusWorld, 0.4)

        const tip = toWorld(s.tipX, s.tipY, 0)
        // Held like a hand would hold it: leaning back toward the viewer and to the right,
        // rocking slightly with each stroke.
        const rock = Math.sin(s.drawP * 150) * 0.06
        const dir = new THREE.Vector3(0.46 + rock, 0.62 - rock * 0.5, 0.56).normalize()
        const drawing: Pose = {
          pos: tip.clone().addScaledVector(dir, unit * 0.49),
          quat: new THREE.Quaternion().setFromUnitVectors(UP, dir),
        }

        let pose: Pose
        stick.visible = true
        if (reduced) {
          pose = lying(rest.x, rest.y, rest.angleEnd, radiusWorld, 2.1)
        } else if (hp < 0.5) {
          const t = smoothstep(0.02, 0.2, hp)
          pose = mix(restStart, drawing, t)
          pose.pos.z += Math.sin(Math.PI * t) * unit * 0.22
        } else {
          // Finished: the stick is lifted away off the right-hand side, clearing the page before it turns.
          const t = smoothstep(0.8, 0.98, hp)
          const away: Pose = {
            pos: new THREE.Vector3(viewW / 2 + unit * 1.1, drawing.pos.y + unit * 0.15, unit * 1.3),
            quat: new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(0.78, 0.3, 0.55).normalize()),
          }
          pose = mix(drawing, away, t)
          stick.visible = t < 1
        }
        stick.position.copy(pose.pos)
        stick.quaternion.copy(pose.quat)

        // Dust: only while the tip is on the paper and moving.
        const onPaper = !reduced && hp > 0.2 && hp < 0.8
        if (onPaper && hadTip) {
          const moved = tip.distanceTo(lastTip)
          const count = Math.min(10, Math.floor((moved / unit) * 90))
          for (let n = 0; n < count; n++) {
            const i = dustCursor
            dustCursor = (dustCursor + 1) % DUST
            const ang = Math.random() * Math.PI * 2
            const speed = (0.15 + Math.random() * 0.9) * unit * 0.22
            dustPos[i * 3] = tip.x + (Math.random() - 0.5) * unit * 0.02
            dustPos[i * 3 + 1] = tip.y + (Math.random() - 0.5) * unit * 0.02
            dustPos[i * 3 + 2] = 0.01
            dustVel[i * 3] = Math.cos(ang) * speed + 0.05 * unit
            dustVel[i * 3 + 1] = Math.sin(ang) * speed - 0.09 * unit
            dustSize[i] = unit * (0.004 + Math.random() * Math.random() * 0.02)
            dustMax[i] = 1.2 + Math.random() * 2.8
            dustLife[i] = dustMax[i]
          }
        }
        lastTip = tip
        hadTip = true
      }

      // Any dust still lying about is blown clear before the page turns.
      const dustFade = reduced ? 0 : 1 - smoothstep(0.86, 0.97, hp)
      for (let i = 0; i < DUST; i++) {
        if (dustLife[i] <= 0) {
          dustAlpha[i] = 0
          continue
        }
        animating = true
        dustLife[i] -= dt
        const damp = Math.pow(0.02, dt) // the dust skids to a stop almost at once
        dustVel[i * 3] *= damp
        dustVel[i * 3 + 1] *= damp
        dustPos[i * 3] += dustVel[i * 3] * dt
        dustPos[i * 3 + 1] += dustVel[i * 3 + 1] * dt
        dustAlpha[i] = 0.75 * smoothstep(0, 0.45, dustLife[i] / dustMax[i]) * dustFade
      }
      dustGeo.attributes.position.needsUpdate = true
      dustGeo.attributes.aAlpha.needsUpdate = true
      dustGeo.attributes.aSize.needsUpdate = true

      // --- A sheet peeling away to show the one beneath it.
      const peel = s.peel
      if (!reduced && peel.active) {
        if (peel.snapshot && s.headingDone && snapshotBuilt !== s.sheetVersion && buildSnapshot()) snapshotBuilt = s.sheetVersion
        const colors = SHEET_COLORS[peel.tone]
        pageMat.uniforms.uFront.value.setHex(colors.front)
        pageMat.uniforms.uBack.value.setHex(colors.back)
        pageMat.uniforms.uUseMap.value = peel.snapshot && hasSnapshot ? 1 : 0
        pageMat.uniforms.uSize.value.set(vw, vh)
        curlPage(peel.p)
        page.visible = true
      } else {
        page.visible = false
      }

      // --- Broken pieces that tumble onto a sheet once it has been uncovered.
      markersAge++
      if (markersAge > 90) {
        markersAge = 0
        Array.from(document.querySelectorAll<HTMLElement>('[data-chunk]'))
          .slice(0, MAX_CHUNKS)
          .forEach((el, n) => {
            if (!props.has(el)) props.set(el, makeProp(el, n))
          })
        props.forEach((prop, el) => {
          if (el.isConnected) return
          scene.remove(prop.object)
          props.delete(el)
        })
        const anySheet = document.querySelector('[data-sheet]')
        screenPx = anySheet ? parseFloat(getComputedStyle(anySheet).minHeight) || 0 : 0
      }
      let i = -1
      props.forEach((prop, el) => {
        i++
        const mesh = prop.object
        if (!el.offsetParent) {
          mesh.visible = false
          return
        }
        const r = el.getBoundingClientRect()
        const sheetRect = prop.sheet ? prop.sheet.getBoundingClientRect() : null
        const toUnits = viewH / vh // pixels to 3D units
        const size = unit * prop.size
        const rest = prop.rest * size // how far its middle sits off the paper
        const half = prop.half * size // half its length
        // How far the curl of a peeling sheet has to be past a spot before a piece this long
        // can lie there without touching the curling paper. In pixels.
        const clearOf = (crease: Crease) => crease.radius * 1.9 + (half * 0.7) / toUnits
        const pastOf = (crease: Crease, x: number, y: number) => (x - vw / 2) * crease.nx + (vh / 2 - y) * crease.ny - crease.d

        // How far a piece has fallen follows the scrolling: it comes down as the visitor
        // scrolls, and goes back up if they scroll back.

        // A spot that is on screen the moment its sheet is uncovered gets its piece from the
        // peel: the piece comes down while the sheet on top is curling away, and touches down
        // just as the curl has moved clear of the spot (any sooner and it would land on paper
        // that is still being peeled away). It settles in the little scrolling that follows.
        const above = prop.sheet ? (s.uncovered.get(prop.sheet) ?? 1) : 1
        let wanted = above >= 1 ? 1 : 0
        let covered = above <= 0 // true while the sheet on top is still over this spot
        if (above > 0 && above < 1) {
          let before = 0
          let cleared = 1
          for (let step = 0; step < 12; step++) {
            const middle = (before + cleared) / 2
            const crease = creaseAt(middle, vw, vh)
            if (pastOf(crease, r.left, r.top) > clearOf(crease)) cleared = middle
            else before = middle
          }
          const start = Math.max(0.02, cleared - 0.55)
          covered = above < cleared
          wanted = covered
            ? TOUCHDOWN * clamp01((above - start) / (cleared - start))
            : TOUCHDOWN + (1 - TOUCHDOWN) * clamp01((above - cleared) / Math.max(0.02, Math.min(0.15, 1 - cleared)))
        }

        // A spot further down the sheet, below the bottom of the screen when the sheet is
        // uncovered, gets its piece as it scrolls into view. A sheet stops scrolling once its
        // bottom edge reaches the bottom of the screen, so a spot low down never gets far up.
        // The fall is therefore timed against the scrolling that is left: the piece touches
        // down when its spot has just come into view (or is well up the screen, for spots that
        // travel further), and has settled by the time the spot stops moving.
        if (sheetRect && r.top - sheetRect.top > vh * 0.95) {
          const scrollLeft = Math.max(0, sheetRect.bottom - Math.max(vh, screenPx))
          const settledAt = Math.max(vh * 0.45, r.top - scrollLeft + vh * 0.02)
          const touchesAt = Math.max(settledAt + vh * 0.03, Math.min(vh * 0.93, settledAt + vh * 0.17))
          const fromScroll =
            r.top >= touchesAt
              ? TOUCHDOWN * (1 - clamp01((r.top - touchesAt) / (vh * 0.55)))
              : TOUCHDOWN + (1 - TOUCHDOWN) * clamp01((touchesAt - r.top) / (touchesAt - settledAt))
          wanted = Math.min(wanted, fromScroll)
        }

        // Nothing is ever left hanging in the air. If the visitor stops scrolling while a piece
        // is part-way down, it finishes its fall by itself (unless the sheet on top is still over
        // its spot, in which case the whole peel is paused and the piece waits with it). Once
        // down it stays down, however the visitor scrolls, until its spot is covered again or
        // has scrolled out of sight.
        if (covered || wanted <= 0.05) prop.settled = false
        else if (prop.settled || now - lastScrollAt > 0.25) wanted = 1
        if (reduced) prop.shown = 1
        else if (wanted <= 0 && r.top > vh * 1.05) prop.shown = 0 // its spot is off the bottom of the screen: nothing to see
        else {
          // Follow the scrolling, but never faster than a real fall, so quick scrolling cannot make it jump.
          const most = dt * (wanted > prop.shown ? 2.4 : 3.2)
          prop.shown += Math.max(-most, Math.min(most, wanted - prop.shown))
        }
        if (prop.shown >= 1 && !covered) prop.settled = true
        if (Math.abs(prop.shown - wanted) > 0.001 && !reduced) animating = true
        const fall = prop.shown

        const own = !reduced && prop.sheet ? (s.peeled.get(prop.sheet) ?? 0) : 0
        mesh.visible = fall > 0 && own < 1 && r.top > -vh && r.top < vh * 2
        if (!mesh.visible) return
        mesh.scale.setScalar(size)
        const landed = lying(r.left, r.top, Number(el.dataset.angle ?? 0), rest / 0.9, i * 1.7)

        // A piece lies on its sheet. When that sheet starts to peel, the lifting paper pushes
        // the piece along ahead of the curl, rolling as it goes, until it is carried off the
        // top of the screen. It is kept a little ahead of the crease, so that no part of it
        // is ever on the curling paper.
        if (own > 0) {
          const crease = creaseAt(own, vw, vh)
          const lead = half * 0.8 + rest
          const pushed = pastOf(crease, r.left, r.top) * toUnits + lead
          if (pushed > 0) {
            landed.pos.x -= crease.nx * pushed
            landed.pos.y -= crease.ny * pushed
            landed.quat.multiply(new THREE.Quaternion().setFromAxisAngle(UP, (pushed / rest) * 0.3))
          }
        }

        // The drop. The piece comes in from above the top of the screen, picks up speed, hits
        // the page, and gives one small bounce as it settles. It starts high enough that its
        // shadow, which falls below and to the right of it, also starts off the top of the
        // screen: the shadow then slides in with the piece instead of appearing from nowhere.
        const falling = Math.min(1, fall / TOUCHDOWN)
        const e = Math.pow(falling, 1.5)
        const settle = clamp01((fall - TOUCHDOWN) / (1 - TOUCHDOWN))
        const bounce = Math.sin(Math.PI * settle) * (1 - settle) * unit * 0.14
        const side = i % 2 === 0 ? 1 : -1
        const startZ = unit * 1.05
        const startY = Math.max(landed.pos.y + viewH * 0.75, viewH / 2 + unit * 0.3 + startZ * 0.79 + half)
        mesh.position.set(
          landed.pos.x + (1 - e) * side * unit * 0.5,
          landed.pos.y + (1 - e) * (startY - landed.pos.y),
          landed.pos.z + (1 - e) * startZ + bounce,
        )
        // While the sheet on top is still curling away, the piece stays above the curl wherever
        // the curl is underneath it, and comes down behind it as it moves off. It never passes
        // through the paper.
        if (above > 0 && above < 1) {
          const crease = creaseAt(above, vw, vh)
          const past = (mesh.position.x * crease.nx + mesh.position.y * crease.ny) / toUnits - crease.d
          const clear = clearOf(crease)
          const over = 1 - smoothstep(clear - crease.radius * 0.9, clear, past)
          mesh.position.z = Math.max(mesh.position.z, over * (crease.radius * 2 * toUnits + half * 0.5 + rest))
        }
        const tumble = (1 - e) * (5 + i * 1.5) + Math.sin(Math.PI * settle) * (1 - settle) * 0.45 * side
        const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(side * 0.6, 0.3, 0.74).normalize(), tumble)
        mesh.quaternion.copy(landed.quat).premultiply(spin)
      })

      renderer.render(scene, camera)

      // If this computer cannot keep up (well under 40 pictures a second while things are
      // moving), draw the 3D layer a step softer. Slow frames that are really the browser
      // idling in the background (very long gaps) are not counted.
      if (elapsed > 0.027 && elapsed < 0.12) slowFrames++
      else slowFrames = Math.max(0, slowFrames - 1)
      if (slowFrames > 45 && quality > 0.65) {
        quality *= 0.82
        slowFrames = 0
        resize()
      }
    }

    const onVisibility = () => {
      const visible = document.visibilityState === 'visible'
      if (visible && !running) {
        running = true
        clock.getDelta()
        raf = requestAnimationFrame(frame)
      } else if (!visible) {
        running = false
        cancelAnimationFrame(raf)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    raf = requestAnimationFrame(frame)

    return () => {
      running = false
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
      pageGeo.dispose()
      pageMat.dispose()
      sheetTexture.dispose()
      stick.geometry.dispose()
      chunkGeos.forEach((geo) => geo.dispose())
      dustGeo.dispose()
      dustMat.dispose()
      material.dispose()
      maps.map.dispose()
      maps.normalMap.dispose()
      maps.roughnessMap.dispose()
      envTexture.dispose()
      pmrem.dispose()
      renderer.dispose()
    }
  }, [state, reduced])

  return <canvas ref={canvasRef} aria-hidden className="fixed inset-0 z-30 w-full h-full pointer-events-none" />
}
