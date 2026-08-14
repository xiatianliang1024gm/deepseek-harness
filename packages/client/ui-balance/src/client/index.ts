/**
 * Balance chip plugin, browser half: the `sidebar.footer.action` occupant
 * reading the DeepSeek account balance over the host.balance RPC. The
 * component owns the snapshot lifecycle (component-local state); this body
 * owns the wire face — the raw RpcResponse unwraps here, so the component
 * receives a plain view or a rejection.
 * Export discipline: packages/client/AGENTS.md.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type { ConnectionHandle } from '@deepseek-ai/dsh-api-remotes/client'
// Type-only: pulls ui-sidebar's SlotMap merge (the 'sidebar.footer.action'
// entry) into this program.
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { BalanceInjected } from './contract.ts'
import { BalanceChip } from './BalanceChip.tsx'
import { en, zh, type BalanceKey } from './locales.ts'

export { BalanceChip } from './BalanceChip.tsx'
export type { BalanceChipProps, BalanceInjected } from './contract.ts'
export type { BalanceKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** The balance chip copy. */
    balance: BalanceKey
  }
}

/** Dictionary namespace owned by this plugin. */
const NS = 'balance'

/** Required services (cordis fiber inject): the slot ledger, locale, and the connection transport. */
export const inject = ['slots', 'locale', 'connection']

/**
 * Client plugin body: register the balance chip into the sidebar foot.
 * The target slot is declared by ui-sidebar's apply, whose activation order
 * relative to this one is NOT constrained; the registration depends on its
 * slot through `slots.inject()`.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'ui-balance: dictionaries')

  const connection = ctx.get('connection') as ConnectionHandle

  const injected = (): BalanceInjected => ({
    loadBalance: async () => {
      const response = await connection.api.host.balance({})
      if (!response.result.ok) {
        throw new Error(response.result.error.message)
      }
      return response.result.value
    },
  })

  ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
    name: 'sidebar.footer.action',
    id: 'balance',
    order: 0,
    locale: NS,
    inject: injected,
  }, BalanceChip))
}
