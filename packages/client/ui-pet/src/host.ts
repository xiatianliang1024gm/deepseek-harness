/**
 * Host-side petdex manifest cache: downloads the public manifest once at
 * boot (Node fetch — no browser CORS) and serves it back to the GUI
 * same-origin, so the picker never crosses petdex's CDN from the browser.
 * The cache is a small state machine (cached / in-flight / failed) with an
 * injectable fetcher for tests; the route handler is the webserver face.
 */
import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { fileURLToPath } from 'node:url'
import { PETDEX_ASSETS_ORIGIN, PETDEX_MANIFEST_URL, PETDEX_SPRITES_ROUTE, type PetdexManifest } from './client/petdex.ts'

/** Same-origin route the browser fetches instead of petdex.dev. */
export const PETDEX_MANIFEST_ROUTE = '/petdex/manifest.json'

/** Same-origin sprite route prefix (local assets + CDN proxy). */
export const PETDEX_SPRITE_ROUTE = PETDEX_SPRITES_ROUTE

/** Local sprite assets shipped with the package, keyed by the route path segment. */
const LOCAL_SPRITES: Readonly<Record<string, string>> = {
  'boba.webp': '../assets/sprite-v2.webp',
}

/** Proxy cache entry cap (oldest evicted on overflow). */
const SPRITE_CACHE_MAX = 24

/** JSON response headers for the manifest route. */
export const MANIFEST_JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' } as const

/**
 * The manifest cache face: read the manifest (cached, fetched on demand)
 * and the webserver route handler serving it.
 */
export interface ManifestCache {
  /**
   * Resolve the manifest: the cached value when present, otherwise one
   * in-flight fetch (deduplicated) that lands the cache. Undefined when
   * the download failed or is still pending.
   * @returns the manifest, or undefined while unavailable.
   */
  get(): Promise<PetdexManifest | undefined>
  /**
   * The webserver route handler: 200 with the manifest JSON once cached,
   * otherwise 503 (the browser falls back to the curated roster).
   * @param _req - the incoming request (path already matched).
   * @param res - the response to fill.
   */
  handler(_req: IncomingMessage, res: ServerResponse): Promise<void>
}

/**
 * Create the manifest cache. Start a download eagerly with
 * {@link ManifestCache.get} right after creation so the GUI finds a warm
 * cache ("pre-downloaded" resource); the handler also fetches lazily on a
 * cold start or after a failure (with an in-flight guard).
 * @param fetcher - fetch implementation (tests inject a stub).
 * @returns the cache face.
 */
export function createManifestCache(fetcher: typeof fetch = fetch): ManifestCache {
  let cached: PetdexManifest | undefined
  let inflight: Promise<PetdexManifest | undefined> | undefined
  const load = async (): Promise<PetdexManifest | undefined> => {
    if (cached !== undefined) return cached
    inflight ??= (async () => {
      try {
        const response = await fetcher(PETDEX_MANIFEST_URL)
        if (!response.ok) return undefined
        const manifest = await response.json() as PetdexManifest
        if (!Array.isArray(manifest.pets)) return undefined
        cached = manifest
        return cached
      } catch {
        return undefined
      } finally {
        inflight = undefined
      }
    })()
    return inflight
  }
  return {
    get: load,
    handler: async (_req: IncomingMessage, res: ServerResponse): Promise<void> => {
      const manifest = await load()
      if (manifest === undefined) {
        res.statusCode = 503
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.end('{"error":"petdex manifest unavailable"}')
        return
      }
      res.statusCode = 200
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.setHeader('cache-control', 'public, max-age=3600')
      res.end(JSON.stringify(manifest))
    },
  }
}

/**
 * Same-origin sprite serving: the shipped local asset when the requested
 * path names one, otherwise a server-side proxy of the sprite CDN (Node
 * fetch sends no browser Referer, so hotlink protection never 403s it).
 * Proxied bodies are cached in memory (oldest evicted at the cap).
 * @param fetcher - fetch implementation (tests inject a stub).
 * @returns the sprite route handler.
 */
export function createSpriteHandler(fetcher: typeof fetch = fetch) {
  const proxyCache = new Map<string, Buffer>()
  const localCache = new Map<string, Buffer>()
  const sendWebp = (res: ServerResponse, body: Buffer): void => {
    res.statusCode = 200
    res.setHeader('content-type', 'image/webp')
    res.setHeader('cache-control', 'public, max-age=3600')
    res.end(body)
  }
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const pathname = new URL(req.url ?? '/', 'http://x').pathname
    if (!pathname.startsWith(PETDEX_SPRITES_ROUTE + '/')) {
      res.statusCode = 404
      res.end()
      return
    }
    const rest = pathname.slice(PETDEX_SPRITES_ROUTE.length + 1)
    const localRel = LOCAL_SPRITES[rest]
    if (localRel !== undefined) {
      try {
        let body = localCache.get(rest)
        if (body === undefined) {
          body = await readFile(fileURLToPath(new URL(localRel, import.meta.url)))
          localCache.set(rest, body)
        }
        sendWebp(res, body)
      } catch {
        res.statusCode = 404
        res.end()
      }
      return
    }
    const cached = proxyCache.get(rest)
    if (cached !== undefined) {
      sendWebp(res, cached)
      return
    }
    try {
      const response = await fetcher(PETDEX_ASSETS_ORIGIN + '/' + rest)
      if (!response.ok) {
        res.statusCode = 502
        res.end()
        return
      }
      const body = Buffer.from(await response.arrayBuffer())
      if (proxyCache.size >= SPRITE_CACHE_MAX) {
        const oldest = proxyCache.keys().next().value
        if (oldest !== undefined) proxyCache.delete(oldest)
      }
      proxyCache.set(rest, body)
      sendWebp(res, body)
    } catch {
      res.statusCode = 502
      res.end()
    }
  }
}
