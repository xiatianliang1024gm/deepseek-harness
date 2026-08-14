/**
 * Balance chip slot contract: the registrant-side props composition for the
 * sidebar-owned `sidebar.footer.action` hole. The owner (ui-sidebar) passes
 * only its column state; the business read arrives through this package's
 * inject face, so the component never sees the wire.
 */
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { BalanceView } from '@deepseek-ai/dsh-host-apiproxy/api'
// Type-only: pulls ui-sidebar's SlotMap merge (the 'sidebar.footer.action' entry).
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'

/** Registrant-private injected share: the one wire read the chip needs. */
export type BalanceInjected = {
  /**
   * Fetch the current DeepSeek account balance; rejects with the gateway
   * message when the read fails (no key configured, endpoint unreachable).
   */
  loadBalance: () => Promise<BalanceView>
}

/**
 * Full component props: layout owner state (the `wide` flag), the standard
 * locale seat, and this package's injected read.
 */
export type BalanceChipProps =
  PropsRuntime<'sidebar.footer.action'> & PropsLocale<'balance'> & BalanceInjected
