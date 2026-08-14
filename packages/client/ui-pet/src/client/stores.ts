/**
 * Pet overlay stores. The persisted store carries the pet identity and
 * placement (slug, position, panel open flag); the catalog store carries the
 * fetched petdex roster and is deliberately NOT persisted (the manifest is
 * ~1.6 MB — whole-value persistence would blow the localStorage quota).
 * Factories only at module level: a module-level handle would be a de-facto
 * singleton surviving plugin reloads.
 */
import { defineStore } from '@deepseek-ai/dsh-client-runtime/client'
import { DEFAULT_PETS, DEFAULT_SLUG, type PetdexPet } from './petdex.ts'

/**
 * Persisted pet-overlay state. Position is null until the user drags the pet:
 * null resolves to the default bottom-right placement at render time.
 */
export interface PetUiState {
  /** Selected pet slug (catalog lookup key). */
  slug: string
  /** Overlay-relative pixel position; null = default bottom-right. */
  position: { x: number; y: number } | null
  /** Whether the pet switcher panel is open. */
  panelOpen: boolean
}

/**
 * Create the persisted pet store handle. Passed as the register store
 * factory (exclusive per-entry instance).
 * @returns the store handle.
 */
export function createPetStore() {
  return defineStore({
    init: (): PetUiState => ({ slug: DEFAULT_SLUG, position: null, panelOpen: false }),
    persist: 'dsh.ui.pet',
    actions: {
      selectPet: (d, slug: string) => { d.slug = slug },
      setPosition: (d, position: { x: number; y: number }) => { d.position = position },
      setPanelOpen: (d, open: boolean) => { d.panelOpen = open },
    },
  })
}

/** Catalog load lifecycle. */
export type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error'

/** Non-persisted petdex catalog state (the roster the picker browses). */
export interface PetCatalogState {
  /** Rows: curated defaults until the manifest lands. */
  pets: readonly PetdexPet[]
  status: CatalogStatus
  /** Human-readable load failure (picker retry surface). */
  error?: string
}

/**
 * Create the catalog store handle. The plugin body creates one instance in
 * apply and hands it to the overlay entry through the inject hooks
 * compartment (a bare observable the renderer binds into useCatalog).
 * @returns the store handle.
 */
export function createPetCatalogStore() {
  return defineStore({
    init: (): PetCatalogState => ({ pets: DEFAULT_PETS, status: 'idle' }),
    actions: {
      beginLoad: (d) => { d.status = 'loading'; delete d.error },
      loadOk: (d, pets: PetdexPet[]) => { d.pets = pets; d.status = 'ready' },
      loadError: (d, error: string) => { d.status = 'error'; d.error = error },
    },
  })
}
