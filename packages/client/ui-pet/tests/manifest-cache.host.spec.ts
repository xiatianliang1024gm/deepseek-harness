import { describe, expect, it } from 'vitest'
import { createManifestCache } from '../src/host.ts'
import type { PetdexPet } from '../src/client/petdex.ts'

const PET: PetdexPet = { slug: 'boba', displayName: 'Boba', kind: 'creature', submittedBy: 'railly', spritesheetUrl: 'https://assets.petdex.dev/curated/boba/sprite-v2.webp', petJsonUrl: 'https://assets.petdex.dev/curated/boba/petjson-v2.json', zipUrl: 'https://assets.petdex.dev/curated/boba/v2/boba.zip', spriteVersionNumber: 2 }
const MANIFEST = { generatedAt: 't', total: 1, pets: [PET] }

function okFetcher() {
  return (async () => new Response(JSON.stringify(MANIFEST), { status: 200 })) as unknown as typeof fetch
}

describe('petdex host manifest cache', () => {
  it('caches the first successful download and serves it repeatedly', async () => {
    const fetcher = okFetcher()
    const cache = createManifestCache(fetcher)
    const first = await cache.get()
    expect(first?.total).toBe(1)
    const second = await cache.get()
    expect(second).toBe(first)
    expect(second?.pets[0]?.slug).toBe('boba')
  })

  it('deduplicates concurrent downloads', async () => {
    let calls = 0
    const fetcher = (async () => { calls += 1; return new Response(JSON.stringify(MANIFEST), { status: 200 }) }) as unknown as typeof fetch
    const cache = createManifestCache(fetcher)
    const [a, b] = await Promise.all([cache.get(), cache.get()])
    expect(calls).toBe(1)
    expect(a).toBe(b)
  })

  it('returns undefined on fetch failure and retries the next read', async () => {
    const calls: number[] = []
    const fetcher = (async () => { calls.push(1); return new Response('nope', { status: 503 }) }) as unknown as typeof fetch
    const cache = createManifestCache(fetcher)
    expect(await cache.get()).toBeUndefined()
    expect(await cache.get()).toBeUndefined()
    expect(calls.length).toBe(2)
  })

  it('rejects a malformed payload and retries', async () => {
    const fetcher = (async () => new Response('{}', { status: 200 })) as unknown as typeof fetch
    const cache = createManifestCache(fetcher)
    expect(await cache.get()).toBeUndefined()
  })

  it('serves the manifest over the route handler once cached', async () => {
    const cache = createManifestCache(okFetcher())
    await cache.get()
    const headers = new Map<string, string>()
    let body = ''
    const res = {
      statusCode: 0,
      setHeader: (name: string, value: string) => { headers.set(name, value) },
      end: (b: string) => { body = b },
    } as never
    await cache.handler({} as never, res)
    const captured = res as unknown as { statusCode: number }
    expect(captured.statusCode).toBe(200)
    expect(headers.get('content-type')).toContain('application/json')
    expect(headers.get('cache-control')).toBe('public, max-age=3600')
    expect((JSON.parse(body) as { total: number }).total).toBe(1)
  })

  it('serves 503 while the manifest is unavailable', async () => {
    const cache = createManifestCache(async () => new Response('nope', { status: 503 }))
    const res = {
      statusCode: 0,
      setHeader: () => undefined,
      end: () => undefined,
    } as never
    await cache.handler({} as never, res)
    expect((res as unknown as { statusCode: number }).statusCode).toBe(503)
  })
})
