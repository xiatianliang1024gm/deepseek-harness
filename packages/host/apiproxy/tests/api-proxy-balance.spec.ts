/**
 * host.balance: the DeepSeek account balance read. The key resolves through
 * the credentials seam under DEEPSEEK_API_KEY (fallback: the environment) —
 * the same source the llm-deepseek provider uses — and the upstream payload
 * maps 1:1 onto the wire view. Missing credentials and every upstream failure
 * (non-ok status, malformed payload, unreachable endpoint) fold into
 * `internal` with the diagnostic message; the method never throws.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import SessionStore from '@deepseek-ai/dsh-session'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import UserQuestionService from '@deepseek-ai/dsh-user-questions'
import {
  CredentialProvider, type CredentialInfo, type CredentialRef, type ResolvedCredential,
} from '@deepseek-ai/dsh-credentials'
import type { RpcRequest, RpcResponse } from '../src/api/rpc.ts'
import { RpcId } from '../src/api/rpc.ts'
import { createApiProxy } from '../src/api-proxy.ts'

const DEFAULTS = { defaultModelSelection: () => ({ provider: 'p', model: 'm' }), cwd: '/tmp' }

let nextRpc = 1
function request<P>(payload: P): RpcRequest<P> {
  return { rpcId: RpcId(`req-${String(nextRpc++)}`), payload }
}

/** In-memory credential provider; an empty map reports every reference unconfigured. */
class MemoryCredentials extends CredentialProvider {
  constructor(ctx: Context, private readonly values: Map<string, string>) {
    super(ctx)
  }

  resolve(ref: CredentialRef): Promise<ResolvedCredential | undefined> {
    const value = this.values.get(ref)
    return Promise.resolve(value === undefined ? undefined : { value, source: 'file' })
  }

  describe(ref: CredentialRef): Promise<CredentialInfo> {
    const configured = this.values.has(ref)
    return Promise.resolve({ configured, ...configured ? { source: 'file' } : {}, writable: true })
  }

  set(ref: CredentialRef, value: string): Promise<void> {
    this.values.set(ref, value)
    return Promise.resolve()
  }

  unset(ref: CredentialRef): Promise<void> {
    this.values.delete(ref)
    return Promise.resolve()
  }
}

/** Mount a context with an optional credential store; provide a fetch stub. */
async function bench(options: {
  values?: Record<string, string>
  credentials?: boolean
  env?: Record<string, string | undefined>
  fetch?: () => Promise<Response>
} = {}): Promise<ReturnType<typeof createApiProxy>> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  await ctx.plugin(SystemPrompt, { persona: '' })
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(UserQuestionService)
  await ctx.plugin(AgentRegistry)
  // Host-stream opener reads the committed-workspace baseline; the stub
  // suffices — the balance read never touches it.
  ctx.provide('workspaceRegistry', { list: () => [] } as never)
  if (options.credentials !== false) {
    await ctx.plugin(MemoryCredentials, new Map(Object.entries(options.values ?? {})))
  }
  vi.stubGlobal('fetch', vi.fn(options.fetch ?? (() => Promise.resolve(new Response(
    JSON.stringify({
      is_available: true,
      balance_infos: [{
        currency: 'CNY', total_balance: '11.51', granted_balance: '0.00', topped_up_balance: '11.51',
      }],
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )))))
  const ambient = options.env?.DEEPSEEK_API_KEY
  if (ambient === undefined) delete process.env.DEEPSEEK_API_KEY
  else process.env.DEEPSEEK_API_KEY = ambient
  return createApiProxy(ctx, DEFAULTS)
}

function expectError(response: RpcResponse<unknown>): { code: string; message: string } {
  expect(response.result.ok).toBe(false)
  if (response.result.ok) throw new Error('unreachable')
  return response.result.error
}

afterEach(() => {
  vi.unstubAllGlobals()
  delete process.env.DEEPSEEK_API_KEY
})

describe('host.balance', () => {
  it('resolves the key through credentials and maps the upstream payload', async () => {
    const api = await bench({ values: { DEEPSEEK_API_KEY: 'sk-fixture' } })
    const response = await api.host.balance(request({}))
    expect(response.result).toEqual({
      ok: true,
      value: {
        available: true,
        entries: [{ currency: 'CNY', totalBalance: '11.51', grantedBalance: '0.00', toppedUpBalance: '11.51' }],
      },
    })
    const fetchMock = vi.mocked(fetch)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]!
    expect(String(url)).toBe('https://api.deepseek.com/user/balance')
    expect((init as RequestInit).headers).toEqual({
      authorization: 'Bearer sk-fixture',
      accept: 'application/json',
    })
  })

  it('falls back to the environment when the credentials seam is absent', async () => {
    const api = await bench({ credentials: false, env: { DEEPSEEK_API_KEY: 'sk-env' } })
    const response = await api.host.balance(request({}))
    expect(response.result.ok).toBe(true)
    if (!response.result.ok) throw new Error('unreachable')
    expect(response.result.value.entries[0]?.totalBalance).toBe('11.51')
  })

  it('answers internal when no key is configured anywhere', async () => {
    const api = await bench({ values: {} })
    const error = expectError(await api.host.balance(request({})))
    expect(error.code).toBe('internal')
    expect(error.message).toContain('DEEPSEEK_API_KEY')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('answers internal when the upstream status is not ok', async () => {
    const api = await bench({
      values: { DEEPSEEK_API_KEY: 'sk-fixture' },
      fetch: () => Promise.resolve(new Response('nope', { status: 500 })),
    })
    const error = expectError(await api.host.balance(request({})))
    expect(error.code).toBe('internal')
    expect(error.message).toContain('answered 500')
  })

  it('answers internal when the upstream payload is malformed', async () => {
    const api = await bench({
      values: { DEEPSEEK_API_KEY: 'sk-fixture' },
      fetch: () => Promise.resolve(new Response(JSON.stringify({ is_available: 'yes' }), { status: 200 })),
    })
    const error = expectError(await api.host.balance(request({})))
    expect(error.code).toBe('internal')
    expect(error.message).toContain('unexpected payload')
  })

  it('answers internal when the upstream is unreachable', async () => {
    const api = await bench({
      values: { DEEPSEEK_API_KEY: 'sk-fixture' },
      fetch: () => Promise.reject(new Error('ECONNREFUSED')),
    })
    const error = expectError(await api.host.balance(request({})))
    expect(error.code).toBe('internal')
    expect(error.message).toContain('ECONNREFUSED')
  })
})
