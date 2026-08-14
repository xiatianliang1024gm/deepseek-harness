/**
 * Pure geometry for the floating pet: drag clamping, throw velocity, panel
 * anchoring, and the default bottom-right placement. No React, no DOM reads
 * — tests drive every function with explicit inputs.
 */

/** 2D point (overlay-relative pixels). */
export interface Vec2 { x: number; y: number }

/** 2D size in pixels. */
export interface Size2 { width: number; height: number }

/** One pointer-move sample during a drag (for throw velocity). */
export interface DragSample { time: number; x: number; y: number }

/** Drag threshold (px) below which a press is a click, not a drag. */
export const DRAG_THRESHOLD_PX = 4
/** Minimum release speed (px/ms) that starts a throw. */
export const THROW_MIN_VELOCITY = 0.3
/** Per-frame velocity decay of a thrown pet. */
export const THROW_FRICTION = 0.92
/** Wall-hit velocity reflection (bounce). */
export const THROW_BOUNCE = -0.5
/** Throw loop stop threshold (px/ms). */
export const THROW_STOP_VELOCITY = 0.02
/** Sprite-to-viewport margin (px). */
export const EDGE_MARGIN = 8

/**
 * Clamp a position so the sprite stays fully inside the viewport with a
 * margin on every side.
 * @param pos - requested position (top-left).
 * @param sprite - sprite size.
 * @param viewport - viewport size.
 * @param margin - edge margin.
 * @returns the clamped position.
 */
export function clampPosition(pos: Vec2, sprite: Size2, viewport: Size2, margin = EDGE_MARGIN): Vec2 {
  const maxX = Math.max(margin, viewport.width - sprite.width - margin)
  const maxY = Math.max(margin, viewport.height - sprite.height - margin)
  return {
    x: Math.min(Math.max(pos.x, margin), maxX),
    y: Math.min(Math.max(pos.y, margin), maxY),
  }
}

/**
 * Default placement: bottom-right corner (classic desktop-pet spot).
 * @param sprite - sprite size.
 * @param viewport - viewport size.
 * @param margin - edge margin.
 * @returns the default top-left position.
 */
export function defaultPosition(sprite: Size2, viewport: Size2, margin = EDGE_MARGIN): Vec2 {
  return {
    x: Math.max(margin, viewport.width - sprite.width - margin),
    y: Math.max(margin, viewport.height - sprite.height - margin),
  }
}

/**
 * Release velocity from the recent drag samples (px/ms): the displacement
 * over the last pair of samples divided by elapsed time; zero for a single
 * sample.
 * @param samples - pointer samples in time order.
 * @returns velocity vector.
 */
export function computeVelocity(samples: readonly DragSample[]): Vec2 {
  let first: DragSample | undefined
  let last: DragSample | undefined
  for (const sample of samples) {
    if (first === undefined) first = sample
    last = sample
  }
  if (first === undefined || last === undefined) return { x: 0, y: 0 }
  const dt = last.time - first.time
  if (dt <= 0) return { x: 0, y: 0 }
  return {
    x: (last.x - first.x) / dt,
    y: (last.y - first.y) / dt,
  }
}

/**
 * One physics step of a thrown pet: advance, bounce off the viewport walls,
 * and decay. Pure for tests.
 * @param pos - current position.
 * @param velocity - current velocity (px/ms).
 * @param sprite - sprite size.
 * @param viewport - viewport size.
 * @param margin - edge margin.
 * @returns the next position and velocity.
 */
export function throwStep(
  pos: Vec2,
  velocity: Vec2,
  sprite: Size2,
  viewport: Size2,
  margin = EDGE_MARGIN,
): { pos: Vec2; velocity: Vec2 } {
  let x = pos.x + velocity.x
  let y = pos.y + velocity.y
  let vx = velocity.x
  let vy = velocity.y
  const maxX = Math.max(margin, viewport.width - sprite.width - margin)
  const maxY = Math.max(margin, viewport.height - sprite.height - margin)
  if (x < margin) { x = margin; vx = -Math.abs(vx) * THROW_BOUNCE }
  else if (x > maxX) { x = maxX; vx = Math.abs(vx) * THROW_BOUNCE }
  if (y < margin) { y = margin; vy = -Math.abs(vy) * THROW_BOUNCE }
  else if (y > maxY) { y = maxY; vy = Math.abs(vy) * THROW_BOUNCE }
  return {
    pos: { x, y },
    velocity: { x: vx * THROW_FRICTION, y: vy * THROW_FRICTION },
  }
}

/**
 * Whether a thrown pet has come to rest.
 * @param velocity - current velocity.
 * @returns true below the stop threshold.
 */
export function throwSettled(velocity: Vec2): boolean {
  return Math.hypot(velocity.x, velocity.y) < THROW_STOP_VELOCITY
}

/**
 * Anchor the switcher panel above the pet, clamped inside the viewport.
 * @param petPos - pet top-left position.
 * @param petSize - pet sprite size.
 * @param panel - panel size.
 * @param viewport - viewport size.
 * @param margin - edge margin.
 * @returns the panel top-left position.
 */
export function panelAnchor(
  petPos: Vec2,
  panel: Size2,
  viewport: Size2,
  margin = EDGE_MARGIN,
): Vec2 {
  const above = { x: petPos.x - 8, y: petPos.y - panel.height - 6 }
  const maxX = Math.max(margin, viewport.width - panel.width - margin)
  const maxY = Math.max(margin, viewport.height - panel.height - margin)
  return {
    x: Math.min(Math.max(above.x, margin), maxX),
    y: Math.min(Math.max(above.y, margin), maxY),
  }
}
