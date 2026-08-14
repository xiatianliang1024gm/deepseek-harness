/**
 * Pet overlay copy. Chinese is the primary product language; English rides
 * alongside. Keys are the namespace dictionary union registered under pet.
 */

/** Chinese copy (primary). */
export const zh = {
  openPicker: '切换宠物',
  petState: '宠物动画',
  stateIdle: '待机',
  stateWave: '挥手',
  stateJump: '跳跃',
  stateRun: '奔跑',
  searchPlaceholder: '搜索宠物…',
  catalogLoading: '正在加载宠物图鉴…',
  catalogError: '宠物图鉴加载失败',
  catalogRetry: '重试',
  catalogEmpty: '没有匹配的宠物',
  catalogSource: '宠物来自 petdex.dev',
  pickerTitle: '选择宠物',
  petPosition: '拖动宠物可移动它，点击挥手，双击跳跃',
} as const

/** English copy. */
export const en = {
  openPicker: 'Switch pet',
  petState: 'Pet animation',
  stateIdle: 'Idle',
  stateWave: 'Wave',
  stateJump: 'Jump',
  stateRun: 'Run',
  searchPlaceholder: 'Search pets…',
  catalogLoading: 'Loading pet gallery…',
  catalogError: 'Failed to load pet gallery',
  catalogRetry: 'Retry',
  catalogEmpty: 'No matching pets',
  catalogSource: 'Pets from petdex.dev',
  pickerTitle: 'Choose pet',
  petPosition: 'Drag the pet to move it, click to wave, double-click to jump',
} as const

/** Dictionary key union (zh and en declare the same keys; en is the canonical shape). */
export type PetKey = keyof typeof en
