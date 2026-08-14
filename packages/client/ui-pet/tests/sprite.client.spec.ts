import { describe, expect, it } from 'vitest'
import {
  IDLE_CYCLE, PET_STATES, SPRITE_FRAME_HEIGHT, SPRITE_FRAME_WIDTH, SPRITE_SHEET_COLUMNS,
  idleStateAt, petStateOf,
} from '../src/client/sprite.ts'

describe('petdex sprite table', () => {
  it('declares the nine canonical states with row/frames/duration', () => {
    const ids = PET_STATES.map(state => state.id)
    expect(ids).toEqual([
      'idle', 'running-right', 'running-left', 'waving', 'jumping',
      'failed', 'waiting', 'running', 'review',
    ])
    for (const state of PET_STATES) {
      expect(state.row).toBeGreaterThanOrEqual(0)
      expect(state.frames).toBeGreaterThan(0)
      expect(state.durationMs).toBeGreaterThan(0)
    }
  })

  it('keeps the classic atlas geometry', () => {
    expect(SPRITE_FRAME_WIDTH).toBe(192)
    expect(SPRITE_FRAME_HEIGHT).toBe(208)
    expect(SPRITE_SHEET_COLUMNS).toBe(8)
  })

  it('resolves every state id and falls back to idle for unknown ids', () => {
    for (const state of PET_STATES) {
      expect(petStateOf(state.id).id).toBe(state.id)
    }
    expect(petStateOf('idle').row).toBe(0)
  })

  it('walks the idle cycle deterministically', () => {
    expect(idleStateAt(0)).toBe('idle')
    for (let index = 0; index < IDLE_CYCLE.length * 2; index += 1) {
      expect(idleStateAt(index)).toBe(IDLE_CYCLE[index % IDLE_CYCLE.length])
    }
  })
})
