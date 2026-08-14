/**
 * PetOverlay: the floating pet entry in the ui-layout 'shell.overlay' list
 * slot. Draws the selected pet's animated spritesheet, lets the user move it
 * (drag + throw physics), react (click wave / double-click jump), and switch
 * pets through the picker panel. The pet also reacts to the current session:
 * while the agent works it waits, and a pending interaction makes it wave.
 *
 * Everything that survives remounts lives in the declared stores (selection,
 * placement, panel state) and the inject catalog source; reaction and drag
 * state is component-local.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PropsRuntime, PropsStore, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { resolvePet, spriteUrlOf } from './petdex.ts'
import type { PetStateId } from './sprite.ts'
import { PET_STATES, idleStateAt } from './sprite.ts'
import { createPetStore } from './stores.ts'
import type { PetOverlayInjected } from './contract/slots.ts'
import {
  clampPosition, computeVelocity, defaultPosition, panelAnchor, throwStep, throwSettled,
  DRAG_THRESHOLD_PX, THROW_MIN_VELOCITY,
  type DragSample, type Vec2,
} from './overlay.ts'
import { PetSprite } from './PetSprite.tsx'
import { PetPicker } from './PetPicker.tsx'
import css from './PetOverlay.module.css'

/** Sprite display scale (192x208 base frame → ~115x125 px). */
const PET_SCALE = 0.6
/** Sprite box size at the display scale. */
const PET_SIZE = { width: 192 * PET_SCALE, height: 208 * PET_SCALE }
/** Switcher panel size (anchor math). */
const PANEL_SIZE = { width: 288, height: 400 }
/** Idle-cycle tick interval while the pet is not reacting. */
const IDLE_TICK_MS = 2400
/** Double-click window for the jump gesture. */
const DOUBLE_CLICK_MS = 320
/** Pointer samples kept for throw velocity. */
const SAMPLE_MAX = 4

/** Full composed props: runtime + store + inject + locale seats. */
export type PetOverlayProps =
  & PropsRuntime<'shell.overlay'>
  & PropsStore<ReturnType<typeof createPetStore>>
  & PetOverlayInjected
  & PropsLocale<'pet'>

/**
 * The floating pet overlay entry.
 * @param props - composed props (framework seats + inject face).
 * @returns the pet shell node.
 */
export function PetOverlay({
  useStore, actions, useSessions, useCatalog, fetchCatalog, t,
}: PetOverlayProps) {
  const ui = useStore(state => state)
  // Current session summary: drives the pet's work/wait reactions.
  const current = useSessions((state) => {
    const id = state.current
    return id === undefined ? undefined : state.byId[id]
  })
  const catalog = useCatalog(state => state)
  const pet = resolvePet(ui.slug, catalog.pets)

  // One-shot reaction (wave/jump/run from gestures or the panel).
  const [reaction, setReaction] = useState<PetStateId | null>(null)
  const reactionTimer = useRef<number | null>(null)
  // Ambient idle cycle tick.
  const [idleTick, setIdleTick] = useState(0)
  // Throw bookkeeping: the direction state drives the sprite while airborne.
  const throwRaf = useRef<number | null>(null)
  const [throwDir, setThrowDir] = useState<'running-left' | 'running-right' | null>(null)
  // Latest store position (the throw loop and drag read through this).
  const positionRef = useRef<Vec2 | null>(ui.position)
  positionRef.current = ui.position

  const playReaction = useCallback((state: PetStateId) => {
    if (throwRaf.current !== null) {
      cancelAnimationFrame(throwRaf.current)
      throwRaf.current = null
      setThrowDir(null)
    }
    setReaction(state)
    if (reactionTimer.current !== null) window.clearTimeout(reactionTimer.current)
    const duration = PET_STATES.find(item => item.id === state)?.durationMs ?? 1000
    reactionTimer.current = window.setTimeout(() => {
      reactionTimer.current = null
      setReaction(null)
    }, duration)
  }, [])

  // Cleanup timers/raf on unmount.
  useEffect(() => {
    return () => {
      if (reactionTimer.current !== null) window.clearTimeout(reactionTimer.current)
      if (throwRaf.current !== null) cancelAnimationFrame(throwRaf.current)
    }
  }, [])

  // Idle cycle: advance while no reaction is playing.
  useEffect(() => {
    if (reaction !== null) return
    const timer = window.setTimeout(() => { setIdleTick(tick => tick + 1) }, IDLE_TICK_MS)
    return () => { window.clearTimeout(timer) }
  }, [reaction, idleTick])

  // Ambient state: work/wait mirrors the agent, otherwise the idle cycle.
  const ambient: PetStateId = current?.running === true
    ? 'waiting'
    : current?.pendingInteraction !== undefined
      ? 'waving'
      : idleStateAt(idleTick)

  const display: PetStateId = reaction ?? (throwDir ?? ambient)

  // ── drag + throw ──────────────────────────────────────────────────────

  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    base: Vec2
    moved: boolean
    samples: DragSample[]
  } | null>(null)
  const lastClickRef = useRef<number>(0)

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (throwRaf.current !== null) {
      cancelAnimationFrame(throwRaf.current)
      throwRaf.current = null
      setThrowDir(null)
    }
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const base = positionRef.current
      ?? defaultPosition(PET_SIZE, { width: window.innerWidth, height: window.innerHeight })
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      base,
      moved: false,
      samples: [{ time: performance.now(), x: event.clientX, y: event.clientY }],
    }
  }, [])

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (drag === null || event.pointerId !== drag.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) drag.moved = true
    if (drag.moved) {
      actions.setPosition(clampPosition(
        { x: drag.base.x + dx, y: drag.base.y + dy },
        PET_SIZE,
        { width: window.innerWidth, height: window.innerHeight },
      ))
    }
    drag.samples.push({ time: performance.now(), x: event.clientX, y: event.clientY })
    if (drag.samples.length > SAMPLE_MAX) drag.samples.shift()
  }, [actions])

  const onPointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (drag === null || event.pointerId !== drag.pointerId) return
    dragRef.current = null
    if (!drag.moved) {
      const now = performance.now()
      if (now - lastClickRef.current < DOUBLE_CLICK_MS) {
        playReaction('jumping')
        lastClickRef.current = 0
      } else {
        playReaction('waving')
        lastClickRef.current = now
      }
      return
    }
    const velocity = computeVelocity(drag.samples)
    if (Math.hypot(velocity.x, velocity.y) >= THROW_MIN_VELOCITY) {
      setThrowDir(velocity.x >= 0 ? 'running-right' : 'running-left')
      let vx = velocity.x
      let vy = velocity.y
      const step = (): void => {
        const base = positionRef.current
          ?? defaultPosition(PET_SIZE, { width: window.innerWidth, height: window.innerHeight })
        const next = throwStep(base, { x: vx, y: vy }, PET_SIZE, { width: window.innerWidth, height: window.innerHeight })
        vx = next.velocity.x
        vy = next.velocity.y
        actions.setPosition(next.pos)
        if (throwSettled(next.velocity)) {
          throwRaf.current = null
          setThrowDir(null)
        } else {
          throwRaf.current = requestAnimationFrame(step)
        }
      }
      throwRaf.current = requestAnimationFrame(step)
    }
  }, [actions, playReaction])

  // ── render ────────────────────────────────────────────────────────────

  const viewport = { width: window.innerWidth, height: window.innerHeight }
  const pos = positionRef.current ?? defaultPosition(PET_SIZE, viewport)
  const anchor = panelAnchor(pos, PANEL_SIZE, viewport)
  const spriteLabel = `${pet.displayName} · ${t('petState')}`

  return (
    <>
      <div
        className={css.overlayEntry}
        style={{ left: pos.x, top: pos.y }}
        data-testid="pet-overlay"
      >
        <div
          className={css.petBody}
          role="img"
          aria-label={spriteLabel}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              playReaction('waving')
            }
          }}
        >
          <PetSprite src={spriteUrlOf(pet)} state={display} scale={PET_SCALE} label={spriteLabel} />
        </div>
        <button
          type="button"
          className={css.switchButton}
          aria-label={t('openPicker')}
          title={t('openPicker')}
          onClick={() => { actions.setPanelOpen(!ui.panelOpen) }}
        >
          🐾
        </button>
      </div>
      {ui.panelOpen && (
        <div style={{ left: anchor.x, top: anchor.y }} className={css.panelHost}>
          <PetPicker
            pet={pet}
            currentSlug={ui.slug}
            catalog={catalog}
            t={t}
            fetchCatalog={fetchCatalog}
            onSelect={(slug) => { actions.selectPet(slug); actions.setPanelOpen(false) }}
            onReact={playReaction}
            onClose={() => { actions.setPanelOpen(false) }}
          />
        </div>
      )}
    </>
  )
}
