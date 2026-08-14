/**
 * Petdex sprite renderer: draws one animation state from a pet spritesheet
 * atlas with pure CSS (background-position keyframes over 192x208 frames),
 * the same technique the petdex gallery uses. Pure presentation — every
 * value arrives through props; no subscriptions.
 */
import { memo, type CSSProperties } from 'react'
import clsx from 'clsx'
import { IDLE_STATE, PET_STATES, SPRITE_FRAME_WIDTH, SPRITE_SHEET_COLUMNS, type PetStateId } from './sprite.ts'
import css from './PetOverlay.module.css'

export interface PetSpriteProps {
  /** Spritesheet atlas URL. */
  src: string
  /** Animation state to play. */
  state: PetStateId
  /** Visual scale (1 = 192x208 px). */
  scale?: number
  /** Extra class on the frame. */
  className?: string
  /** Static first frame (picker thumbnails): no keyframes. */
  static?: boolean
  /** aria-label; default "Pet animation". */
  label?: string
}

/**
 * Resolve the CSS custom-property face for one sprite render. Pure and
 * exported for tests.
 * @param src - atlas URL.
 * @param state - animation state id.
 * @param sheetWidth - atlas width in px (8 columns always; kept explicit for tests).
 * @returns the custom-property map driving the sprite CSS.
 */
export function spriteStyleVars(
  src: string,
  state: PetStateId,
  sheetWidth = SPRITE_SHEET_COLUMNS * SPRITE_FRAME_WIDTH,
): CSSProperties {
  const anim = PET_STATES.find(s => s.id === state) ?? IDLE_STATE
  return {
    '--sprite-url': `url("${src.replace(/"/g, '\\"')}")`,
    '--sprite-row': anim.row,
    '--sprite-frames': anim.frames,
    '--sprite-duration': `${anim.durationMs}ms`,
    '--sprite-sheet-width': `${sheetWidth}px`,
  } as CSSProperties
}

/**
 * One animated (or static) pet sprite frame.
 * @param props - sprite render props.
 * @returns the sprite node.
 */
export const PetSprite = memo(function PetSprite({
  src,
  state,
  scale = 1,
  className,
  static: isStatic = false,
  label = 'Pet animation',
}: PetSpriteProps) {
  return (
    <div
      className={clsx(css.spriteFrame, className)}
      role="img"
      aria-label={label}
      style={{ '--pet-scale': scale } as CSSProperties}
    >
      <div
        // Remount per state: a fresh node restarts the keyframe loop from
        // frame 0, so one-shot reactions (wave/jump) begin cleanly.
        key={isStatic ? undefined : state}
        className={isStatic ? css.spriteStatic : css.sprite}
        style={spriteStyleVars(src, state)}
      />
    </div>
  )
})
