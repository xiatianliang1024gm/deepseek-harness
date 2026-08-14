/**
 * Petdex sprite sheet vocabulary: the classic 8x9 (and v2 8x11) animation
 * atlas format — 192x208 frames, 8 columns, one animation per row — plus the
 * animation-state table every pet shares (external pet package format
 * constants; they stay fixed). Pure module, no React.
 */

/** Width of one sprite frame in px (atlas column unit). */
export const SPRITE_FRAME_WIDTH = 192
/** Height of one sprite frame in px (atlas row unit). */
export const SPRITE_FRAME_HEIGHT = 208
/** Atlas column count: every petdex sheet is 8 frames wide. */
export const SPRITE_SHEET_COLUMNS = 8

/** The nine standard pet animation states (petdex state table). */
export type PetStateId =
  | 'idle'
  | 'running-right'
  | 'running-left'
  | 'waving'
  | 'jumping'
  | 'failed'
  | 'waiting'
  | 'running'
  | 'review'

/** One animation state: which atlas row, how many frames, one loop duration. */
export interface PetState {
  id: PetStateId
  /** Atlas row index (0-based). */
  row: number
  /** Frame count of the loop. */
  frames: number
  /** One loop duration in ms. */
  durationMs: number
}

/** The idle state entry; the shared fallback for unknown state ids. */
export const IDLE_STATE: PetState = { id: 'idle', row: 0, frames: 6, durationMs: 1100 }

/** The shared petdex animation-state table (row/frames/duration from the petdex sprite spec). */
export const PET_STATES: readonly PetState[] = [
  IDLE_STATE,
  { id: 'running-right', row: 1, frames: 8, durationMs: 1060 },
  { id: 'running-left', row: 2, frames: 8, durationMs: 1060 },
  { id: 'waving', row: 3, frames: 4, durationMs: 700 },
  { id: 'jumping', row: 4, frames: 5, durationMs: 840 },
  { id: 'failed', row: 5, frames: 8, durationMs: 1220 },
  { id: 'waiting', row: 6, frames: 6, durationMs: 1010 },
  { id: 'running', row: 7, frames: 6, durationMs: 820 },
  { id: 'review', row: 8, frames: 6, durationMs: 1030 },
]

/**
 * Ambient idle cycle: mostly idle with occasional attention gestures, the
 * same mix the petdex floater uses when nothing is happening.
 */
export const IDLE_CYCLE: readonly PetStateId[] = [
  'idle', 'idle', 'idle', 'waiting', 'waving', 'jumping', 'review', 'idle',
]

/**
 * Look up one state entry; unknown ids fall back to idle (a catalog pet may
 * carry states the table does not know yet).
 * @param id - animation state id.
 * @returns the state entry.
 */
export function petStateOf(id: PetStateId): PetState {
  return PET_STATES.find(state => state.id === id) ?? IDLE_STATE
}

/**
 * Pick the idle-cycle state for one tick index.
 * @param index - monotonically increasing tick.
 * @returns the state to play.
 */
export function idleStateAt(index: number): PetStateId {
  return IDLE_CYCLE[index % IDLE_CYCLE.length] ?? 'idle'
}
