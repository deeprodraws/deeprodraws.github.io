export type Tone = 'paper' | 'dark'

/** Colours shared by the page and the 3D scene. */
export const INK = '#171513'
export const PAPER = '#ece7dd'
export const DARK = '#0b0b0b'
export const CHALK = '#f0ece4'

/**
 * Everything the moving parts of the page tell each other, updated every frame:
 * the hero lettering, the peeling sheets, and the 3D scene all read and write here.
 */
export type SceneState = {
  /** Where the charcoal tip should touch the page, in viewport pixels. */
  tipX: number
  tipY: number
  /** 0..1 through the pinned hero, while the headline is being drawn. */
  heroP: number
  /** 0..1 through shading in the headline. */
  drawP: number
  /** Goes up whenever the hero sheet's paper or lettering is repainted, so the 3D copy knows to refresh. */
  sheetVersion: number
  /** True once the finished headline is on the page. */
  headingDone: boolean
  /** The sheet that is being peeled away right now, if any. */
  peel: {
    active: boolean
    /** 0..1 through the peel. */
    p: number
    tone: Tone
    /** True for the hero, whose drawn side is copied onto the curling paper. */
    snapshot: boolean
  }
  /** For each sheet, how far the sheet on top of it has been peeled away (1 = fully uncovered). */
  uncovered: Map<Element, number>
  /** For each sheet, how far it has been peeled away itself (1 = gone). */
  peeled: Map<Element, number>
}

export const initialSceneState = (): SceneState => ({
  tipX: 0,
  tipY: 0,
  heroP: 0,
  drawP: 0,
  sheetVersion: 0,
  headingDone: false,
  peel: { active: false, p: 0, tone: 'paper', snapshot: false },
  uncovered: new Map(),
  peeled: new Map(),
})
