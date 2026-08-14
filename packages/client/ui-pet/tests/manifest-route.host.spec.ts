/**
 * REAL-composition coverage: a test-only cordis.yml booted through the
 * vendored Loader mounts the webserver row and this plugin's node half,
 * and the assertions observe the user-visible same-origin manifest route
 * (the pre-downloaded petdex catalog). The external petdex network is the
 * one mocked input: global fetch is stubbed, per the composition policy.
 * The assertions themselves use the real fetch captured before the stub.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import Include from '@deepseek-ai/cordis-plugin-include'
import HttpServer from '@deepseek-ai/dsh-host-webserver'
import { apply, inject } from '@deepseek-ai/dsh-client-ui-pet'
import { PETDEX_MANIFEST_ROUTE } from '../src/host.ts'

let root: string | undefined
let context: Context | undefined

afterEach(async () => {
  await context?.fiber.dispose()
  context = undefined
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  root = undefined
  vi.unstubAllGlobals()
})

const MANIFEST_JSON = JSON.stringify({ generatedAt: 't', total: 1, pets: [{ slug: 'boba', displayName: 'Boba' }] })
const realFetch = globalThis.fetch.bind(globalThis)

/** Boot a cordis.yml with the webserver row plus the ui-pet node half. */
async function loadComposition(port = 0): Promise<Context> {
  root = await mkdtemp(join(tmpdir(), 'dsh-ui-pet-loader-'))
  const configPath = join(root, 'cordis.yml')
  await writeFile(configPath, [
    "- name: '@deepseek-ai/dsh-host-webserver'",
    '  config:',
    "    host: '127.0.0.1'",
    `    port: ${String(port)}`,
    "- name: '@deepseek-ai/dsh-client-ui-pet'",
    '',
  ].join('\n'))

  const ctx = new Context()
  ctx.baseUrl = pathToFileURL(root).href + '/'
  await ctx.plugin(Loader)
  ctx.loader.builtins.include = Include
  const modules = new Map<string, unknown>([
    ['@deepseek-ai/dsh-host-webserver', HttpServer],
    ['@deepseek-ai/dsh-client-ui-pet', { inject, apply }],
  ])
  ctx.loader.internal = {
    version: 'v2',
    async import(specifier: string) {
      if (!modules.has(specifier)) throw new Error('unexpected Loader import: ' + specifier)
      return modules.get(specifier)
    },
  } as unknown as NonNullable<typeof ctx.loader.internal>
  await ctx.loader.create({
    name: 'cordis:include',
    config: { path: pathToFileURL(configPath).href },
  })
  await ctx.loader.await()
  return ctx
}

describe('petdex same-origin manifest route', () => {
  it('serves the pre-downloaded manifest to the GUI', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(MANIFEST_JSON, { status: 200 })))
    const ctx = await loadComposition()
    const port = (ctx.get('webServer') as { port: number }).port
    const response = await realFetch('http://127.0.0.1:' + String(port) + PETDEX_MANIFEST_ROUTE)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    const body = await response.json() as { total: number }
    expect(body.total).toBe(1)
  })

  it('answers 503 while the download is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 503 })))
    const ctx = await loadComposition()
    const port = (ctx.get('webServer') as { port: number }).port
    const response = await realFetch('http://127.0.0.1:' + String(port) + PETDEX_MANIFEST_ROUTE)
    expect(response.status).toBe(503)
    expect(response.headers.get('content-type')).toContain('application/json')
  })

  it('pre-downloads at boot (fetch happens before any request)', async () => {
    const fetcher = vi.fn(async () => new Response(MANIFEST_JSON, { status: 200 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await loadComposition()
    const port = (ctx.get('webServer') as { port: number }).port
    const response = await realFetch('http://127.0.0.1:' + String(port) + PETDEX_MANIFEST_ROUTE)
    expect(response.status).toBe(200)
    // The eager boot download warms the cache before the GUI ever asks.
    expect(fetcher).toHaveBeenCalled()
  })

  it('serves the shipped local sprite asset same-origin', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 503 })))
    const ctx = await loadComposition()
    const port = (ctx.get('webServer') as { port: number }).port
    const response = await realFetch('http://127.0.0.1:' + String(port) + '/petdex/sprites/boba.webp')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('image/webp')
    const body = await response.arrayBuffer()
    expect(body.byteLength).toBeGreaterThan(1000)
  })

  it('proxies CDN sprites same-origin and caches them', async () => {
    const fakeSprite = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4])
    const fetcher = vi.fn(async (_input: string) => new Response(fakeSprite, { status: 200 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await loadComposition()
    const port = (ctx.get('webServer') as { port: number }).port
    const url = 'http://127.0.0.1:' + String(port) + '/petdex/sprites/pets/peach-abc/sprite.webp'
    const first = await realFetch(url)
    expect(first.status).toBe(200)
    expect(first.headers.get('content-type')).toContain('image/webp')
    expect(fetcher).toHaveBeenCalledWith('https://assets.petdex.dev/pets/peach-abc/sprite.webp')
    const second = await realFetch(url)
    expect(second.status).toBe(200)
    // The second hit comes from the proxy cache, not a second CDN fetch
    // (the boot manifest pre-download is the only other fetch).
    const spriteCalls = fetcher.mock.calls.filter(call => call[0].includes('/pets/'))
    expect(spriteCalls).toHaveLength(1)
  })

  it('answers 502 when the CDN sprite proxy fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 403 })))
    const ctx = await loadComposition()
    const port = (ctx.get('webServer') as { port: number }).port
    const response = await realFetch('http://127.0.0.1:' + String(port) + '/petdex/sprites/pets/peach-abc/sprite.webp')
    expect(response.status).toBe(502)
  })
})
