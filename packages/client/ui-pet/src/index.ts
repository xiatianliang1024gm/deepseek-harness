/** Host loader entry for the pet overlay plugin: pre-downloads the petdex
 * manifest at boot and serves it to the GUI same-origin (the browser
 * cannot read petdex's CDN directly — its CORS headers vary by origin/edge).
 * The browser half lives under src/client and registers the overlay slot.
 */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import { createManifestCache, createSpriteHandler, PETDEX_MANIFEST_ROUTE } from './host.ts'
import { PETDEX_SPRITES_ROUTE } from './client/petdex.ts'

/** Services required before the manifest and sprite routes can register. */
export const inject = ['webServer']

/**
 * Register the same-origin manifest and sprite routes and start the
 * boot-time pre-download. The download is fire-and-forget: the GUI serves
 * the curated roster until the cache warms, and the route itself fetches
 * lazily as a backstop for cold starts and failures. The sprite route serves
 * the shipped local asset first, then proxies the CDN (server-side, so
 * hotlink protection never 403s it).
 * @param ctx - host context with the webserver service.
 */
export function apply(ctx: Context): void {
  const cache = createManifestCache()
  const sprites = createSpriteHandler()
  ctx.effect(() => {
    const disposeManifest = ctx.webServer.register({
      kind: 'exact',
      path: PETDEX_MANIFEST_ROUTE,
      handler: (req, res) => cache.handler(req, res),
    })
    const disposeSprites = ctx.webServer.register({
      kind: 'prefix',
      path: PETDEX_SPRITES_ROUTE,
      handler: sprites,
    })
    void cache.get()
    return () => {
      disposeManifest()
      disposeSprites()
    }
  }, 'ui-pet: manifest + sprite routes')
}
