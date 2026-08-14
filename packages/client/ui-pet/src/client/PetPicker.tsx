/**
 * Pet switcher panel: the current pet's identity, one-shot animation buttons,
 * and a searchable grid over the petdex catalog. Internal presentation
 * component — plain props only; catalog rows and the selection live in the
 * plugin stores, the search text is component-local.
 */
import { useEffect, useMemo, useState } from 'react'
import type { TranslateNS } from '@deepseek-ai/dsh-client-ui-slots'
import { filterPets, spriteUrlOf, type PetdexPet } from './petdex.ts'
import type { PetCatalogState } from './stores.ts'
import type { PetStateId } from './sprite.ts'
import { PetSprite } from './PetSprite.tsx'
import css from './PetOverlay.module.css'

/** Picker panel props (assembled by the overlay entry). */
export interface PetPickerProps {
  /** Currently selected pet. */
  pet: PetdexPet
  /** Selected pet slug (grid highlight). */
  currentSlug: string
  /** Catalog snapshot (rows + load status). */
  catalog: PetCatalogState
  /** Locale seat for the 'pet' namespace. */
  t: TranslateNS<'pet'>
  /** Start/refresh the catalog load. */
  fetchCatalog: () => Promise<void>
  /** Select a pet (the overlay persists and closes). */
  onSelect: (slug: string) => void
  /** Trigger a one-shot reaction on the current pet. */
  onReact: (state: PetStateId) => void
  /** Close the panel. */
  onClose: () => void
}

/** How many grid cells render at most (search narrows the 4.5k-row manifest). */
const GRID_LIMIT = 60

/**
 * The pet switcher panel.
 * @param props - picker props.
 * @returns the panel node.
 */
export function PetPicker({ pet, currentSlug, catalog, t, fetchCatalog, onSelect, onReact, onClose }: PetPickerProps) {
  const [query, setQuery] = useState('')

  // Load on first open; retry is an explicit button.
  useEffect(() => {
    if (catalog.status === 'idle') void fetchCatalog()
  }, [catalog.status, fetchCatalog])

  const matches = useMemo(
    () => filterPets(catalog.pets, query).slice(0, GRID_LIMIT),
    [catalog.pets, query],
  )

  return (
    <div className={css.panel} role="dialog" aria-label={t('pickerTitle')} data-testid="pet-picker">
      <div className={css.panelHeader}>
        <div className={css.petMeta}>
          <span className={css.petName}>{pet.displayName}</span>
          <span className={css.petSub}>{pet.kind} · {pet.submittedBy}</span>
        </div>
        <button type="button" className={css.panelClose} aria-label={t('openPicker')} onClick={onClose}>×</button>
      </div>

      <div className={css.stateRow}>
        <button type="button" className={css.stateButton} onClick={() => { onReact('idle') }}>{t('stateIdle')}</button>
        <button type="button" className={css.stateButton} onClick={() => { onReact('waving') }}>{t('stateWave')}</button>
        <button type="button" className={css.stateButton} onClick={() => { onReact('jumping') }}>{t('stateJump')}</button>
        <button type="button" className={css.stateButton} onClick={() => { onReact('running') }}>{t('stateRun')}</button>
      </div>

      <input
        className={css.search}
        type="search"
        placeholder={t('searchPlaceholder')}
        value={query}
        onChange={(event) => { setQuery(event.target.value) }}
      />

      {catalog.status === 'loading' && (
        <div className={css.statusLine}>{t('catalogLoading')}</div>
      )}
      {catalog.status === 'error' && (
        <div className={css.statusLine}>
          <span>{t('catalogError')}</span>
          <button type="button" className={css.retryButton} onClick={() => { void fetchCatalog() }}>{t('catalogRetry')}</button>
        </div>
      )}
      {matches.length === 0 ? (
        <div className={css.statusLine}>{t('catalogEmpty')}</div>
      ) : (
        <div className={css.grid}>
          {matches.map(item => (
            <button
              key={item.slug}
              type="button"
              className={css.gridCell}
              data-active={item.slug === currentSlug ? 'true' : undefined}
              onClick={() => { onSelect(item.slug) }}
              title={item.displayName}
            >
              <PetSprite src={spriteUrlOf(item)} state="idle" scale={0.5} static label={item.displayName} />
              <span className={css.gridLabel}>{item.displayName}</span>
            </button>
          ))}
        </div>
      )}

      <div className={css.panelFooter}>{t('catalogSource')}</div>
    </div>
  )
}
