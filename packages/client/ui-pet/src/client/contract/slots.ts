/**
 * Registration contracts of the pet overlay: the injected business face the
 * overlay entry composes (the catalog selector hook bound from the inject
 * hooks compartment, plus the catalog loader callback). Consumers compose
 * their full props through the four-share intersection.
 */
import type { SnapshotSelectorHook } from '@deepseek-ai/dsh-client-ui-slots'
import type { PetCatalogState } from '../stores.ts'

/** The overlay entry's injected business face. */
export interface PetOverlayInjected {
  /** Catalog snapshot selector (bound from the inject 'catalog' source). */
  useCatalog: SnapshotSelectorHook<PetCatalogState>
  /** Load (or retry) the petdex catalog; no-op while loading or ready. */
  fetchCatalog: () => Promise<void>
}
