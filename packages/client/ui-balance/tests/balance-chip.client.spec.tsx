// @vitest-environment jsdom
/**
 * ui-balance browser half on a real cordis Context with the test runtime:
 * the plugin registers the balance chip at sidebar.footer.action, the inject
 * face unwraps the host.balance RPC (an error branch becomes a rejection),
 * the chip fetches on mount and renders the amount in both sidebar widths,
 * clicking refreshes, and a failed read shows the failure copy. Disposal
 * rides the plugin fiber (HMR safety). The node half and the invariant
 * companion are exercised over the same Context.
 */
import { describe, expect, it, vi } from 'vitest'
import { afterEach } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { SlotTestRuntime, type FeatureHandle } from '@deepseek-ai/dsh-client-test-runtime'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import type { ConnectionHandle } from '@deepseek-ai/dsh-api-remotes/client'
// Type-only: pulls ui-sidebar's SlotMap merge (the 'sidebar.footer.action' entry).
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { BalanceView } from '@deepseek-ai/dsh-host-apiproxy/api'
import type { BalanceInjected } from '../src/client/contract.ts'
import { apply, inject } from '../src/client/index.ts'
import { apply as nodeApply } from '../src/index.ts'

const VIEW: BalanceView = {
  available: true,
  entries: [{ currency: 'CNY', totalBalance: '11.51', grantedBalance: '0.00', toppedUpBalance: '11.51' }],
}

/** One ready RpcResponse for host.balance. */
const okResponse = (): unknown => ({
  rpcId: 'rpc-1',
  result: { ok: true, value: VIEW },
})

/** One failed RpcResponse for host.balance. */
const failResponse = (message: string): unknown => ({
  rpcId: 'rpc-1',
  result: { ok: false, error: { code: 'internal', message, details: {} } },
})

async function bench(balance: () => Promise<unknown>): Promise<{
  runtime: SlotTestRuntime
  handle: FeatureHandle
  entry: () => {
    id: string | undefined
    order: number | undefined
    locale: string | undefined
    inject: (() => BalanceInjected) | undefined
  }
}> {
  const runtime = await SlotTestRuntime.create()
  const locale = new LocaleRuntime(runtime.ctx)
  locale.setLocale('zh')
  runtime.provide('locale', locale)
  runtime.slots.installLocale(locale)
  runtime.provide('connection', {
    isLoopback: true,
    api: { host: { balance } },
  } as unknown as Partial<ConnectionHandle>)
  await runtime.declare({ 'sidebar.footer.action': { kind: 'list', scope: 'root' } })
  const handle = await runtime.mount({ inject, apply })
  return {
    runtime,
    handle,
    entry: () => {
      const entry = runtime.slots.entries('sidebar.footer.action')[0]
      if (entry === undefined) {
        return { id: undefined, order: undefined, locale: undefined, inject: undefined }
      }
      return {
        id: entry.options.id,
        order: entry.options.order,
        locale: entry.locale,
        inject: entry.inject as unknown as (() => BalanceInjected) | undefined,
      }
    },
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ui-balance browser plugin', () => {
  it('registers the chip at sidebar.footer.action and unwraps the balance RPC', async () => {
    const balance = vi.fn(() => Promise.resolve(okResponse()))
    const b = await bench(balance)
    try {
      expect(b.entry()).toMatchObject({ id: 'balance', order: 0, locale: 'balance' })
      const injected = b.entry().inject?.()
      expect(injected).toBeTypeOf('object')
      expect(await injected?.loadBalance()).toEqual(VIEW)
      expect(balance).toHaveBeenCalledWith({})
    } finally {
      await b.handle.dispose()
      await b.runtime.dispose()
    }
  })

  it('rejects with the gateway message when the balance read fails', async () => {
    const b = await bench(() => Promise.resolve(failResponse('host.balance: no key')))
    try {
      const injected = b.entry().inject?.()
      await expect(injected?.loadBalance()).rejects.toThrow('host.balance: no key')
    } finally {
      await b.handle.dispose()
      await b.runtime.dispose()
    }
  })

  it('renders the amount in the wide chip and fetches on mount', async () => {
    const balance = vi.fn(() => Promise.resolve(okResponse()))
    const b = await bench(balance)
    try {
      const view = b.runtime.renderSlot('sidebar.footer.action', { wide: true })
      expect(await view.view.findByText('¥11.51')).toBeTruthy()
      expect(view.view.getByText('余额')).toBeTruthy()
      expect(balance).toHaveBeenCalledTimes(1)
    } finally {
      await b.handle.dispose()
      await b.runtime.dispose()
    }
  })

  it('refreshes the balance on click', async () => {
    const balance = vi.fn(() => Promise.resolve(okResponse()))
    const b = await bench(balance)
    try {
      const view = b.runtime.renderSlot('sidebar.footer.action', { wide: true })
      await view.view.findByText('¥11.51')
      fireEvent.click(view.view.getByRole('button'))
      await view.view.findByText('¥11.51')
      expect(balance).toHaveBeenCalledTimes(2)
    } finally {
      await b.handle.dispose()
      await b.runtime.dispose()
    }
  })

  it('switches to the rail icon when the sidebar collapses', async () => {
    const b = await bench(() => Promise.resolve(okResponse()))
    try {
      const view = b.runtime.renderSlot('sidebar.footer.action', { wide: true })
      await view.view.findByText('¥11.51')
      view.update({ wide: false })
      expect(view.view.getByRole('button')).toBeTruthy()
      expect(view.view.getByText('¥')).toBeTruthy()
      expect(view.view.queryByText('余额')).toBeNull()
    } finally {
      await b.handle.dispose()
      await b.runtime.dispose()
    }
  })

  it('shows the failure copy when the read fails', async () => {
    const b = await bench(() => Promise.resolve(failResponse('host.balance: endpoint down')))
    try {
      const view = b.runtime.renderSlot('sidebar.footer.action', { wide: true })
      expect(await view.view.findByText('余额获取失败')).toBeTruthy()
    } finally {
      await b.handle.dispose()
      await b.runtime.dispose()
    }
  })

  it('disposes the registration with the plugin fiber (HMR safety)', async () => {
    const b = await bench(() => Promise.resolve(okResponse()))
    await b.handle.dispose()
    expect(b.runtime.slots.entries('sidebar.footer.action')).toEqual([])
    await b.runtime.dispose()
  })

  it('node half is an inert loader seat', () => {
    // The invariant companion is mounted by the vitest-wide invariant host on
    // every Context this suite creates; its registration is covered there.
    expect(() => { nodeApply() }).not.toThrow()
  })
})
