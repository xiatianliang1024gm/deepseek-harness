import { describe, expect, it } from 'vitest'
import {
  clampPosition, computeVelocity, defaultPosition, panelAnchor, throwSettled, throwStep,
} from '../src/client/overlay.ts'

const SPRITE = { width: 115, height: 125 }
const VIEWPORT = { width: 1000, height: 800 }

describe('overlay geometry', () => {
  it('clamps the sprite inside the viewport with a margin', () => {
    expect(clampPosition({ x: -50, y: -50 }, SPRITE, VIEWPORT)).toEqual({ x: 8, y: 8 })
    expect(clampPosition({ x: 5000, y: 5000 }, SPRITE, VIEWPORT)).toEqual({ x: 1000 - 115 - 8, y: 800 - 125 - 8 })
    expect(clampPosition({ x: 100, y: 200 }, SPRITE, VIEWPORT)).toEqual({ x: 100, y: 200 })
  })

  it('defaults to the bottom-right corner', () => {
    expect(defaultPosition(SPRITE, VIEWPORT)).toEqual({ x: 1000 - 115 - 8, y: 800 - 125 - 8 })
  })

  it('computes throw velocity from drag samples', () => {
    expect(computeVelocity([])).toEqual({ x: 0, y: 0 })
    expect(computeVelocity([{ time: 0, x: 0, y: 0 }])).toEqual({ x: 0, y: 0 })
    const samples = [
      { time: 0, x: 0, y: 0 },
      { time: 100, x: 50, y: 25 },
    ]
    expect(computeVelocity(samples)).toEqual({ x: 0.5, y: 0.25 })
  })

  it('advances a thrown pet with bounce and decay', () => {
    const step = throwStep({ x: 100, y: 100 }, { x: 0.5, y: 0.4 }, SPRITE, VIEWPORT)
    expect(step.pos).toEqual({ x: 100.5, y: 100.4 })
    expect(step.velocity.x).toBeCloseTo(0.5 * 0.92)
    // Wall bounce: a fast left/up throw reflects and decays.
    const bounce = throwStep({ x: 8, y: 8 }, { x: -0.5, y: -0.5 }, SPRITE, VIEWPORT)
    expect(bounce.pos.x).toBe(8)
    expect(bounce.pos.y).toBe(8)
    expect(bounce.velocity.x).toBeCloseTo(0.5 * 0.5 * 0.92)
    expect(bounce.velocity.y).toBeCloseTo(0.5 * 0.5 * 0.92)
  })

  it('reports settled throws below the stop threshold', () => {
    expect(throwSettled({ x: 0.01, y: 0.01 })).toBe(true)
    expect(throwSettled({ x: 0.5, y: 0 })).toBe(false)
  })

  it('anchors the panel above the pet, clamped into the viewport', () => {
    const pet = { x: 500, y: 500 }
    const panel = { width: 288, height: 400 }
    expect(panelAnchor(pet, panel, VIEWPORT)).toEqual({ x: 492, y: 94 })
    // A pet near the top still keeps the panel on screen.
    const top = panelAnchor({ x: 500, y: 8 }, panel, VIEWPORT)
    expect(top.y).toBeGreaterThanOrEqual(8)
  })
})
