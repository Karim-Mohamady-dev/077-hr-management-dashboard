import en from '../../locales/en/common.json'
import ar from '../../locales/ar/common.json'

export type Lang = 'en' | 'ar'

type Dict = Record<string, unknown>

const dicts: Record<Lang, Dict> = {
  en: en as Dict,
  ar: ar as Dict,
}

function lookup(dict: Dict, key: string): unknown {
  let current: unknown = dict
  for (const part of key.split('.')) {
    if (current === null || typeof current !== 'object') return undefined
    current = (current as Dict)[part]
  }
  return current
}

export function t(lang: Lang, key: string): string {
  const value = lookup(dicts[lang], key) ?? lookup(dicts.en, key)
  return typeof value === 'string' ? value : key
}

export function formatNumber(lang: Lang, value: number): string {
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US').format(value)
}

export function formatMoney(lang: Lang, value: number): string {
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(value)
}

export function formatDate(lang: Lang, value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}
