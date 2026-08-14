/**
 * Petdex catalog data layer: the wire vocabulary of the public manifest
 * (https://petdex.dev/api/manifest), the curated fallback roster, and the
 * fetch helper. Pure module — no React, no store, no ctx; tests drive the
 * fetch through an injected fetcher.
 */

/** One pet row of the public petdex manifest (external wire contract). */
export interface PetdexPet {
  /** Stable gallery slug, also the install key. */
  slug: string
  /** Human-facing name (any locale). */
  displayName: string
  /** 'character' | 'creature' | 'object' | ... */
  kind: string
  /** Gallery submitter handle; nullable in the live manifest. */
  submittedBy: string | null
  /** The 8-column animation atlas (192x208 frames). */
  spritesheetUrl: string
  /** pet.json metadata document. */
  petJsonUrl: string
  /** Original pet package zip. */
  zipUrl: string
  /** 1 = classic 8x9 atlas; 2 = v2 8x11 atlas. */
  spriteVersionNumber: number
}

/** Response envelope of the public manifest endpoint. */
export interface PetdexManifest {
  generatedAt: string
  total: number
  pets: PetdexPet[]
}

/**
 * The documented public manifest endpoint of the petdex gallery. External
 * protocol constant (the pet package format and manifest API are the two
 * stable build surfaces petdex documents for consumers), so it stays fixed.
 */
export const PETDEX_MANIFEST_URL = 'https://petdex.dev/api/manifest'

/**
 * Direct CDN location of the same manifest (what the documented endpoint
 * redirects to). Tried second: some browser origins get CORS on the CDN host
 * but not through the redirect, so a direct request covers the split.
 */
export const PETDEX_ASSETS_MANIFEST_URL = 'https://assets.petdex.dev/manifests/petdex-v1.json'

/**
 * Same-origin mirror served by this plugin's host half (see src/host.ts):
 * the host pre-downloads the manifest at boot and serves it here, so the
 * browser fetch never crosses petdex's CDN. Tried first; falls through to
 * the cross-origin URLs on hosts without the route (404 or 503).
 */
export const PETDEX_SAME_ORIGIN_ROUTE = '/petdex/manifest.json'

/**
 * The sprite CDN origin (server-side fetches only — the CDN 403s browser
 * requests via hotlink protection). The host proxy and the client URL
 * rewrite share this constant.
 */
export const PETDEX_ASSETS_ORIGIN = 'https://assets.petdex.dev'

/**
 * Same-origin sprite route prefix served by this plugin's host half: local
 * assets first, then a server-side proxy of the sprite CDN (no browser
 * Referer, so no hotlink 403).
 */
export const PETDEX_SPRITES_ROUTE = '/petdex/sprites'

/**
 * Sprite route paths for pets shipped with the package (deterministic,
 * offline-capable). Extended as more assets are added.
 */
export const LOCAL_SPRITE_PATHS: Readonly<Record<string, string>> = {
  boba: PETDEX_SPRITES_ROUTE + '/boba.webp',
}

/** Default pet: Boba, the canonical petdex example (v2 8x11 atlas). */
export const BOB: PetdexPet = {
  slug: 'boba', displayName: 'Boba', kind: 'creature', submittedBy: 'railly',
  spritesheetUrl: 'https://assets.petdex.dev/curated/boba/sprite-v2.webp',
  petJsonUrl: 'https://assets.petdex.dev/curated/boba/petjson-v2.json',
  zipUrl: 'https://assets.petdex.dev/curated/boba/v2/boba.zip', spriteVersionNumber: 2,
}

/**
 * Curated fallback roster: well-known pets with pinned spritesheet URLs, used
 * as the initial catalog before (or without) the manifest fetch and as the
 * offline/error fallback. Order is the picker's default display order.
 */
export const DEFAULT_PETS: readonly PetdexPet[] = [
  BOB,
  { slug: 'peach', displayName: 'Peach', kind: 'creature', submittedBy: 'ivbutsykin', spritesheetUrl: 'https://assets.petdex.dev/pets/peach-0ba5438250dd/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/peach-0ba5438250dd/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/peach-0ba5438250dd/zip.zip', spriteVersionNumber: 1 },
  { slug: 'pixel', displayName: 'Pixel', kind: 'creature', submittedBy: 'btutal', spritesheetUrl: 'https://assets.petdex.dev/pets/pixel-11e1aa38af81/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/pixel-11e1aa38af81/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/pixel-11e1aa38af81/zip.zip', spriteVersionNumber: 1 },
  { slug: 'mochi', displayName: 'Mochi', kind: 'creature', submittedBy: 'Aoi', spritesheetUrl: 'https://assets.petdex.dev/pets/mochi-c8ceaf04b7d3/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/mochi-c8ceaf04b7d3/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/mochi-c8ceaf04b7d3/zip.zip', spriteVersionNumber: 1 },
  { slug: 'lucky', displayName: 'Lucky', kind: 'object', submittedBy: 'Siugurd', spritesheetUrl: 'https://assets.petdex.dev/pets/lucky-5d7c07f493cb/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/lucky-5d7c07f493cb/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/lucky-5d7c07f493cb/zip.zip', spriteVersionNumber: 1 },
  { slug: 'homelander', displayName: 'Homelander', kind: 'character', submittedBy: 'Serhat', spritesheetUrl: 'https://assets.petdex.dev/pets/homelander-dbbb6a60a484/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/homelander-dbbb6a60a484/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/homelander-dbbb6a60a484/zip.zip', spriteVersionNumber: 1 },
  { slug: 'mecha-xiaobai', displayName: '机甲小白', kind: 'character', submittedBy: '369772958', spritesheetUrl: 'https://assets.petdex.dev/pets/mecha-xiaobai-d9c53c86fadc/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/mecha-xiaobai-d9c53c86fadc/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/mecha-xiaobai-d9c53c86fadc/zip.zip', spriteVersionNumber: 1 },
  { slug: 'shuangsheng-linger', displayName: '双生灵儿', kind: 'creature', submittedBy: '369772958', spritesheetUrl: 'https://assets.petdex.dev/pets/shuangsheng-linger-7d5ed5f6f3b3/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/shuangsheng-linger-7d5ed5f6f3b3/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/shuangsheng-linger-7d5ed5f6f3b3/zip.zip', spriteVersionNumber: 1 },
  { slug: 'hyein', displayName: 'Hyein', kind: 'character', submittedBy: 'yingqi', spritesheetUrl: 'https://assets.petdex.dev/pets/hyein-b31aa62bb6e6/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/hyein-b31aa62bb6e6/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/hyein-b31aa62bb6e6/zip.zip', spriteVersionNumber: 1 },
  { slug: 'jill-stingray', displayName: 'Jill Stingray', kind: 'character', submittedBy: 'anigilator322', spritesheetUrl: 'https://assets.petdex.dev/pets/jill-stingray-336a9824fa9a/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/jill-stingray-336a9824fa9a/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/jill-stingray-336a9824fa9a/zip.zip', spriteVersionNumber: 1 },
  { slug: 'dalek', displayName: 'Dalek（戴立克）', kind: 'character', submittedBy: 'hanjin714', spritesheetUrl: 'https://assets.petdex.dev/pets/dalek-3b4e6dd71c5a/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/dalek-3b4e6dd71c5a/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/dalek-3b4e6dd71c5a/zip.zip', spriteVersionNumber: 1 },
  { slug: 'glass-index-bridge', displayName: 'Glass Index Bridge', kind: 'object', submittedBy: 'codexfede', spritesheetUrl: 'https://assets.petdex.dev/pets/glass-index-bridge-e3d28ecfea1b/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/glass-index-bridge-e3d28ecfea1b/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/glass-index-bridge-e3d28ecfea1b/zip.zip', spriteVersionNumber: 1 },
  { slug: 'aqua', displayName: 'Aqua', kind: 'character', submittedBy: 'smallyyh0721', spritesheetUrl: 'https://assets.petdex.dev/pets/aqua-e921e78b803e/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/aqua-e921e78b803e/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/aqua-e921e78b803e/zip.zip', spriteVersionNumber: 1 },
  { slug: 'biscuit', displayName: 'Biscuit', kind: 'creature', submittedBy: 'jiaao w.', spritesheetUrl: 'https://assets.petdex.dev/pets/biscuit-381b3c415e5a/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/biscuit-381b3c415e5a/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/biscuit-381b3c415e5a/zip.zip', spriteVersionNumber: 1 },
  { slug: 'sakura', displayName: 'Sakura', kind: 'character', submittedBy: 'wang c.', spritesheetUrl: 'https://assets.petdex.dev/pets/sakura-7bd1aa651488/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/sakura-7bd1aa651488/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/sakura-7bd1aa651488/zip.zip', spriteVersionNumber: 1 },
  { slug: 'yuki', displayName: 'Yuki', kind: 'character', submittedBy: 'usohy', spritesheetUrl: 'https://assets.petdex.dev/pets/yuki-92d0aaf401bc/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/yuki-92d0aaf401bc/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/yuki-92d0aaf401bc/zip.zip', spriteVersionNumber: 1 },
  { slug: 'aoi', displayName: 'Aoi', kind: 'character', submittedBy: 'cn-wenyu', spritesheetUrl: 'https://assets.petdex.dev/pets/aoi-befa73ca310d/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/aoi-befa73ca310d/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/aoi-befa73ca310d/zip.zip', spriteVersionNumber: 1 },
  { slug: 'kuro', displayName: 'Kuro', kind: 'creature', submittedBy: 'newideas99', spritesheetUrl: 'https://assets.petdex.dev/pets/kuro-89414de0aaa4/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/kuro-89414de0aaa4/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/kuro-89414de0aaa4/zip.zip', spriteVersionNumber: 1 },
  { slug: 'tama', displayName: 'Tama', kind: 'character', submittedBy: 'destiny-9527', spritesheetUrl: 'https://assets.petdex.dev/pets/tama-0b8bcb70d303/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/tama-0b8bcb70d303/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/tama-0b8bcb70d303/zip.zip', spriteVersionNumber: 1 },
  { slug: 'momo', displayName: 'Momo', kind: 'character', submittedBy: 'Ccgh G.', spritesheetUrl: 'https://assets.petdex.dev/pets/momo-7ec3215e1d3a/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/momo-7ec3215e1d3a/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/momo-7ec3215e1d3a/zip.zip', spriteVersionNumber: 1 },
  { slug: 'pom', displayName: 'Dota2-POM', kind: 'character', submittedBy: 'liamlai88', spritesheetUrl: 'https://assets.petdex.dev/pets/pom-248f1c25489b/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/pom-248f1c25489b/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/pom-248f1c25489b/zip.zip', spriteVersionNumber: 1 },
  { slug: 'pudding', displayName: 'Pudding', kind: 'creature', submittedBy: 'Jiahao C.', spritesheetUrl: 'https://assets.petdex.dev/pets/pudding-292f445493c0/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/pudding-292f445493c0/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/pudding-292f445493c0/zip.zip', spriteVersionNumber: 1 },
  { slug: 'cocoa', displayName: 'Cocoa', kind: 'creature', submittedBy: 'hanlayaya', spritesheetUrl: 'https://assets.petdex.dev/pets/cocoa-76eadc7e240a/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/cocoa-76eadc7e240a/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/cocoa-76eadc7e240a/zip.zip', spriteVersionNumber: 1 },
  { slug: 'peanut', displayName: 'Peanut', kind: 'creature', submittedBy: 'adamholter', spritesheetUrl: 'https://assets.petdex.dev/pets/peanut-72c02e93d2f7/sprite.webp', petJsonUrl: 'https://assets.petdex.dev/pets/peanut-72c02e93d2f7/petjson.json', zipUrl: 'https://assets.petdex.dev/pets/peanut-72c02e93d2f7/zip.zip', spriteVersionNumber: 1 },
]

/** Default selected pet (first curated row). */
export const DEFAULT_SLUG: string = BOB.slug

/**
 * Resolve one pet entry by slug, preferring the live catalog and falling back
 * to the curated roster. Pure.
 * @param slug - selected pet slug.
 * @param catalog - current catalog rows (curated or fetched).
 * @returns the entry, or the first curated row when the slug is unknown.
 */
export function resolvePet(slug: string, catalog: readonly PetdexPet[]): PetdexPet {
  return catalog.find(pet => pet.slug === slug)
    ?? DEFAULT_PETS.find(pet => pet.slug === slug)
    ?? BOB
}

/**
 * Resolve the display URL of a pet's spritesheet: the shipped local asset
 * when one exists, otherwise the same-origin proxy path (the CDN 403s
 * browser requests via hotlink protection). Non-CDN URLs pass through.
 * @param pet - the pet row.
 * @returns the sprite URL the browser should load.
 */
export function spriteUrlOf(pet: PetdexPet): string {
  const local = LOCAL_SPRITE_PATHS[pet.slug]
  if (local !== undefined) return local
  if (pet.spritesheetUrl.startsWith(PETDEX_ASSETS_ORIGIN)) {
    return PETDEX_SPRITES_ROUTE + pet.spritesheetUrl.slice(PETDEX_ASSETS_ORIGIN.length)
  }
  return pet.spritesheetUrl
}

/**
 * Fetch and validate the petdex manifest. Tries the documented endpoint, then
 * its direct CDN twin; the first 2xx with a pets array wins.
 * @param fetcher - fetch implementation (tests inject a stub).
 * @returns the parsed manifest.
 * @throws when every candidate fails (transport, non-2xx, or malformed).
 */
export async function fetchPetdexManifest(fetcher: typeof fetch = fetch): Promise<PetdexManifest> {
  let lastError: unknown = new Error('petdex manifest request failed')
  for (const url of [PETDEX_SAME_ORIGIN_ROUTE, PETDEX_MANIFEST_URL, PETDEX_ASSETS_MANIFEST_URL]) {
    try {
      const response = await fetcher(url)
      if (!response.ok) {
        lastError = new Error(`petdex manifest request failed: ${response.status} ${response.statusText}`)
        continue
      }
      const manifest = await response.json() as PetdexManifest
      if (!Array.isArray(manifest.pets)) {
        lastError = new Error('petdex manifest response is malformed: missing pets array')
        continue
      }
      return manifest
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

/**
 * Filter the catalog for the picker: case-insensitive substring match over
 * display name, slug, and submitter.
 * @param pets - catalog rows.
 * @param query - trimmed search text; empty matches everything.
 * @returns matching rows in catalog order.
 */
export function filterPets(pets: readonly PetdexPet[], query: string): PetdexPet[] {
  const needle = query.trim().toLowerCase()
  if (needle === '') return [...pets]
  return pets.filter(pet =>
    pet.displayName.toLowerCase().includes(needle)
    || pet.slug.toLowerCase().includes(needle)
    || (pet.submittedBy ?? '').toLowerCase().includes(needle))
}
