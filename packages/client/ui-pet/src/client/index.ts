/**
 * Pet overlay plugin, browser half: registers the floating pet into the
 * layout-owned 'shell.overlay' list slot (additive entry), seats the persisted
 * pet store, and injects the petdex catalog source + loader. The catalog store
 * instance is created in apply and handed through the inject hooks compartment
 * so the picker subscribes through the framework's one binding machinery.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import { PetOverlay } from './PetOverlay.tsx'
import { createPetCatalogStore, createPetStore } from './stores.ts'
import { fetchPetdexManifest } from './petdex.ts'
import { en, zh, type PetKey } from './locales.ts'

export type { PetOverlayInjected } from './contract/slots.ts'
export type { PetOverlayProps } from './PetOverlay.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** Pet overlay copy. */
    pet: PetKey
  }
}

/** Dictionary namespace owned by this plugin. */
const NS = 'pet'

/** Required services (cordis fiber inject). */
export const inject = ['slots', 'locale']

/**
 * Client plugin body: register dictionaries, then the overlay entry.
 * @param ctx - Client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'ui-pet: dictionaries')

  // One catalog instance for the plugin fiber; the inject face exposes it as
  // a bare observable (useCatalog) plus the loader callback.
  const catalog = createPetCatalogStore().create()

  ctx.effect(() => {
    const dispose = ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay',
      id: 'ui-pet.floater',
      locale: NS,
      store: createPetStore,
      // Raw hooks shape: the renderer binds 'catalog' into useCatalog; the
      // component's PetOverlayInjected share derives from this return.
      inject: () => ({
        hooks: { catalog },
        fetchCatalog: async (): Promise<void> => {
          const state = catalog.getSnapshot()
          if (state.status === 'loading' || state.status === 'ready') return
          catalog.actions.beginLoad()
          try {
            const manifest = await fetchPetdexManifest()
            catalog.actions.loadOk(manifest.pets)
          } catch (error) {
            catalog.actions.loadError(error instanceof Error ? error.message : String(error))
          }
        },
      }),
    }, PetOverlay))
    return dispose
  }, 'ui-pet: overlay registration')
}
