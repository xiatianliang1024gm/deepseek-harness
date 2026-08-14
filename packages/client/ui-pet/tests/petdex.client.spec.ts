import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PETS, DEFAULT_SLUG, PETDEX_MANIFEST_URL, fetchPetdexManifest, filterPets, resolvePet, spriteUrlOf,
  type PetdexPet,
} from '../src/client/petdex.ts'

const BOB = DEFAULT_PETS[0]!

describe('petdex catalog', () => {
  it('curates a non-empty default roster with a pinned default slug', () => {
    expect(DEFAULT_PETS.length).toBeGreaterThan(0)
    expect(DEFAULT_SLUG).toBe(BOB.slug)
    for (const pet of DEFAULT_PETS) {
      expect(pet.slug).toBeTruthy()
      expect(pet.spritesheetUrl).toMatch(/^https:\/\//)
    }
  })

  it('fetches and parses the public manifest', async () => {
    const fetcher = (async () => new Response(
      JSON.stringify({ generatedAt: 't', total: 1, pets: [BOB] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )) as unknown as typeof fetch
    const manifest = await fetchPetdexManifest(fetcher)
    expect(manifest.total).toBe(1)
    expect(manifest.pets[0]!.slug).toBe(BOB.slug)
  })

  it('tries the same-origin route first, then the CDN endpoints', async () => {
    const urls: string[] = []
    const fetcher = (async (input: string) => {
      urls.push(input)
      const ok = input === 'https://assets.petdex.dev/manifests/petdex-v1.json'
      return ok
        ? new Response(JSON.stringify({ generatedAt: 't', total: 1, pets: [BOB] }), { status: 200 })
        : new Response('nope', { status: 404 })
    }) as unknown as typeof fetch
    const manifest = await fetchPetdexManifest(fetcher)
    expect(manifest.pets[0]!.slug).toBe(BOB.slug)
    expect(urls).toEqual([
      '/petdex/manifest.json',
      'https://petdex.dev/api/manifest',
      'https://assets.petdex.dev/manifests/petdex-v1.json',
    ])
  })

  it('succeeds via the same-origin route directly', async () => {
    const fetcher = (async (input: string) => {
      if (input !== '/petdex/manifest.json') throw new Error('unexpected URL: ' + input)
      return new Response(JSON.stringify({ generatedAt: 't', total: 1, pets: [BOB] }), { status: 200 })
    }) as unknown as typeof fetch
    const manifest = await fetchPetdexManifest(fetcher)
    expect(manifest.total).toBe(1)
  })

  it('throws on non-2xx responses', async () => {
    const fetcher = (async () => new Response('nope', { status: 500 })) as unknown as typeof fetch
    await expect(fetchPetdexManifest(fetcher)).rejects.toThrow(/500/)
  })

  it('throws on a malformed payload without a pets array', async () => {
    const fetcher = (async () => new Response('{}', { status: 200 })) as unknown as typeof fetch
    await expect(fetchPetdexManifest(fetcher)).rejects.toThrow(/malformed/)
  })

  it('filters by display name, slug, and submitter case-insensitively', () => {
    const pets: PetdexPet[] = [
      BOB,
      { ...BOB, slug: 'other', displayName: '机甲小白', submittedBy: '369772958' },
    ]
    expect(filterPets(pets, '')).toHaveLength(2)
    expect(filterPets(pets, 'boba')).toHaveLength(1)
    expect(filterPets(pets, '机甲')).toHaveLength(1)
    expect(filterPets(pets, '369772958')).toHaveLength(1)
    expect(filterPets(pets, 'nope')).toHaveLength(0)
  })

  it('filters without crashing on a null submitter field', () => {
    const pets: PetdexPet[] = [
      BOB,
      { ...BOB, slug: 'blank', displayName: 'Blank Pet', submittedBy: null },
    ]
    expect(filterPets(pets, 'boba')).toHaveLength(1)
    expect(filterPets(pets, 'blank')).toHaveLength(1)
    expect(filterPets(pets, '')).toHaveLength(2)
  })

  it('resolves by slug with curated fallbacks', () => {
    expect(resolvePet(BOB.slug, [BOB]).slug).toBe(BOB.slug)
    expect(resolvePet('unknown', [BOB]).slug).toBe(BOB.slug)
    expect(resolvePet('unknown', []).slug).toBe(DEFAULT_PETS[0]!.slug)
  })

  it('keeps the manifest endpoint constant (external protocol)', () => {
    expect(PETDEX_MANIFEST_URL).toBe('https://petdex.dev/api/manifest')
  })

  it('resolves sprite URLs to the local asset or the same-origin proxy', () => {
    expect(spriteUrlOf(BOB)).toBe('/petdex/sprites/boba.webp')
    const remote = { ...BOB, slug: 'peach', spritesheetUrl: 'https://assets.petdex.dev/pets/peach-abc/sprite.webp' }
    expect(spriteUrlOf(remote)).toBe('/petdex/sprites/pets/peach-abc/sprite.webp')
    const foreign = { ...BOB, slug: 'foreign', spritesheetUrl: 'https://other.cdn/pet.webp' }
    expect(spriteUrlOf(foreign)).toBe('https://other.cdn/pet.webp')
  })
})
