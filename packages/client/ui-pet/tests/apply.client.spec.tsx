import { Context } from '@deepseek-ai/cordis'
import { describe, expect, it, vi } from 'vitest'
import { SlotRegistry } from '@deepseek-ai/dsh-client-runtime/client'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { apply, inject } from '@deepseek-ai/dsh-client-ui-pet/client'
import type { PetdexPet } from '../src/client/petdex.ts'

async function bench() {
  const ctx = new Context()
  await ctx.plugin(SlotRegistry).await()
  const locale = new LocaleRuntime(ctx)
  ctx.provide('locale', locale)
  const slots = ctx.get('slots') as SlotRegistry
  // The ui-layout frame declares shell.overlay; declare the same shape here.
  slots.register(
    {
      name: 'root',
      children: { 'shell.overlay': { kind: 'list', scope: 'root' } },
    } as never,
    () => null,
  )
  return { ctx, slots, locale }
}

const SAMPLE_PET: PetdexPet = {
  slug: 'boba', displayName: 'Boba', kind: 'creature', submittedBy: 'railly',
  spritesheetUrl: 'https://assets.petdex.dev/curated/boba/sprite-v2.webp',
  petJsonUrl: 'https://assets.petdex.dev/curated/boba/petjson-v2.json',
  zipUrl: 'https://assets.petdex.dev/curated/boba/v2/boba.zip', spriteVersionNumber: 2,
}

interface InjectFace {
  hooks: { catalog: { getSnapshot(): unknown } }
  fetchCatalog: () => Promise<void>
}

interface CatalogView {
  getSnapshot(): { status: string; error?: string; pets: PetdexPet[] }
}

describe('ui-pet apply', () => {
  it('declares only the services it uses', () => {
    expect(inject).toEqual(['slots', 'locale'])
  })

  it('registers the overlay entry with store, locale, and catalog inject face', async () => {
    const b = await bench()
    await b.ctx.plugin({ inject: [...inject], apply }).await()
    const entries = b.slots.entries('shell.overlay')
    expect(entries).toHaveLength(1)
    const entry = entries[0]!
    expect(entry.options.id).toBe('ui-pet.floater')
    expect(entry.locale).toBe('pet')
    expect(entry.store).toBeDefined()
    const face = (entry.inject as unknown as () => InjectFace)()
    expect(face.hooks.catalog).toBeDefined()
    expect(typeof face.fetchCatalog).toBe('function')
  })

  it('loads the petdex manifest through the injected loader', async () => {
    const b = await bench()
    await b.ctx.plugin({ inject: [...inject], apply }).await()
    const entry = b.slots.entries('shell.overlay')[0]!
    const face = (entry.inject as unknown as () => InjectFace)()
    const catalog = face.hooks.catalog as unknown as CatalogView
    expect(catalog.getSnapshot().status).toBe('idle')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ generatedAt: 't', total: 1, pets: [SAMPLE_PET] }),
      { status: 200 },
    )))
    try {
      await face.fetchCatalog()
    } finally {
      vi.unstubAllGlobals()
    }
    const after = catalog.getSnapshot()
    expect(after.status).toBe('ready')
    expect(after.pets[0]!.slug).toBe('boba')
  })

  it('reports catalog load failures and retries', async () => {
    const b = await bench()
    await b.ctx.plugin({ inject: [...inject], apply }).await()
    const entry = b.slots.entries('shell.overlay')[0]!
    const face = (entry.inject as unknown as () => InjectFace)()
    const catalog = face.hooks.catalog as unknown as CatalogView
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 503 })))
    try {
      await face.fetchCatalog()
    } finally {
      vi.unstubAllGlobals()
    }
    expect(catalog.getSnapshot().status).toBe('error')
    expect(catalog.getSnapshot().error).toContain('503')

    // A retry (status 'error') reloads and lands the catalog.
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ generatedAt: 't', total: 1, pets: [SAMPLE_PET] }),
      { status: 200 },
    )))
    try {
      await face.fetchCatalog()
    } finally {
      vi.unstubAllGlobals()
    }
    expect(catalog.getSnapshot().status).toBe('ready')
  })

  it('removes the entry on teardown', async () => {
    const b = await bench()
    const fiber = b.ctx.plugin({ inject: [...inject], apply })
    await fiber.await()
    expect(b.slots.entries('shell.overlay')).toHaveLength(1)
    await fiber.dispose()
    expect(b.slots.entries('shell.overlay')).toHaveLength(0)
  })
})
