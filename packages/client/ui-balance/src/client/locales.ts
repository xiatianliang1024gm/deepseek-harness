/** `balance` namespace dictionaries. */

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'chip.label': '余额',
  'chip.amount': '{symbol}{total}',
  'chip.loading': '加载中…',
  'chip.error': '余额获取失败',
  'chip.detail': '账户余额 {total} {currency}（充值 {topup} / 赠送 {granted}）',
  'action.refresh': '刷新余额',
} satisfies Record<string, string>

/** The balance namespace key union. */
export type BalanceKey = keyof typeof zh

/** English dictionary, checked complete against the zh key set. */
export const en = {
  'chip.label': 'Balance',
  'chip.amount': '{symbol}{total}',
  'chip.loading': 'Loading…',
  'chip.error': 'Balance unavailable',
  'chip.detail': 'Account balance {total} {currency} (top-up {topup} / grant {granted})',
  'action.refresh': 'Refresh balance',
} satisfies Record<BalanceKey, string>
