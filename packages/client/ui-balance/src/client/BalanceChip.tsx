/**
 * Balance chip: the sidebar footer action showing the DeepSeek account
 * balance. Component-local state only — the snapshot is fetched on mount and
 * refreshed by clicking the chip (wide) or its rail icon; the inject face
 * carries the wire call, so the component never sees the transport. A stale
 * in-flight read cannot overwrite a newer one (request-id guard).
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import {
  IconRefreshOutline16, IconWarningOutline16, Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { BalanceView } from '@deepseek-ai/dsh-host-apiproxy/api'
import type { BalanceChipProps } from './contract.ts'
import css from './BalanceChip.module.css'

/** Balance chip states: the snapshot is either loading, ready, or failed. */
type ChipState =
  | { status: 'loading' }
  | { status: 'ready'; view: BalanceView }
  | { status: 'error'; message: string }

/** Common currency symbols; unknown codes fall back to their ISO code. */
const CURRENCY_SYMBOLS: Record<string, string> = {
  CNY: '¥', USD: '$', EUR: '€', GBP: '£', JPY: '¥',
}

/** One visible symbol for a currency code. */
function symbolOf(currency: string): string {
  return CURRENCY_SYMBOLS[currency] ?? currency
}

/**
 * Render the balance chip.
 * @param props - owner column state, localized copy, and the injected read.
 * @returns the footer-action chip.
 */
export function BalanceChip({ wide, loadBalance, t }: BalanceChipProps) {
  const [state, setState] = useState<ChipState>({ status: 'loading' })
  const requestId = useRef(0)

  const reload = useCallback(async (): Promise<void> => {
    const id = ++requestId.current
    setState({ status: 'loading' })
    try {
      const view = await loadBalance()
      if (requestId.current !== id) return
      setState({ status: 'ready', view })
    } catch (error) {
      if (requestId.current !== id) return
      setState({
        status: 'error',
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }, [loadBalance])

  useEffect(() => {
    void reload()
  }, [reload])

  const entry = state.status === 'ready' ? state.view.entries[0] : undefined
  const readyText = entry === undefined
    ? t('chip.error')
    : t('chip.amount', { symbol: symbolOf(entry.currency), total: entry.totalBalance })
  const detail = state.status === 'ready' && entry !== undefined
    ? t('chip.detail', {
      total: entry.totalBalance,
      currency: entry.currency,
      topup: entry.toppedUpBalance,
      granted: entry.grantedBalance,
    })
    : state.status === 'error'
      ? state.message
      : t('chip.loading')

  if (!wide) {
    return (
      <Tooltip label={detail} delayMs={500}>
        <button
          type="button"
          className={css.railButton}
          aria-label={t('action.refresh')}
          onClick={() => { void reload() }}
        >
          {state.status === 'error' && <IconWarningOutline16 />}
          {state.status === 'loading' && <IconRefreshOutline16 />}
          {state.status === 'ready' && entry !== undefined && (
            <span className={css.railSymbol}>{symbolOf(entry.currency)}</span>
          )}
        </button>
      </Tooltip>
    )
  }

  return (
    <Tooltip label={detail} delayMs={500}>
      <button
        type="button"
        className={clsx(css.chip, state.status === 'error' && css.error)}
        aria-label={t('action.refresh')}
        onClick={() => { void reload() }}
      >
        <span className={css.label}>{t('chip.label')}</span>
        {state.status === 'ready'
          ? <span className={css.value}>{readyText}</span>
          : <span className={clsx(css.value, css.muted)}>
            {state.status === 'error' ? t('chip.error') : t('chip.loading')}
          </span>}
        {state.status === 'error'
          ? <IconWarningOutline16 className={css.icon} />
          : <IconRefreshOutline16 className={css.icon} />}
      </button>
    </Tooltip>
  )
}
