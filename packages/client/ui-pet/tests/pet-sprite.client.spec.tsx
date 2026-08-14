// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { PetSprite, spriteStyleVars } from '../src/client/PetSprite.tsx'

afterEach(() => {
  cleanup()
})

describe('PetSprite', () => {
  it('renders an animated frame with per-state custom properties', () => {
    const { container } = render(<PetSprite src="https://x/sprite.webp" state="waving" label="Boba" />)
    const frame = container.querySelector('[role="img"]')
    expect(frame?.getAttribute('aria-label')).toBe('Boba')
    const sprite = frame?.querySelector<HTMLElement>('div')
    expect(sprite?.style.getPropertyValue('--sprite-row')).toBe('3')
    expect(sprite?.style.getPropertyValue('--sprite-frames')).toBe('4')
    expect(sprite?.style.getPropertyValue('--sprite-duration')).toBe('700ms')
    expect(sprite?.style.getPropertyValue('--sprite-sheet-width')).toBe('1536px')
    expect(sprite?.style.getPropertyValue('--sprite-url')).toContain('sprite.webp')
  })

  it('renders a static first frame for picker thumbnails', () => {
    const { container } = render(<PetSprite src="https://x/sprite.webp" state="idle" static />)
    const frame = container.querySelector('[role="img"]')
    const sprite = frame?.querySelector<HTMLElement>('div')
    expect(sprite?.className).toContain('spriteStatic')
    expect(sprite?.style.getPropertyValue('--sprite-row')).toBe('0')
  })

  it('maps every state through the shared table', () => {
    const jumping = spriteStyleVars('https://x/s.webp', 'jumping') as Record<string, string | number>
    expect(jumping['--sprite-row']).toBe(4)
    expect(jumping['--sprite-frames']).toBe(5)
  })
})
