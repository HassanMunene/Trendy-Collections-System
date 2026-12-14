import { useSyncExternalStore } from 'react'
import type { Customer, Roll, StockItem } from '../api/types'

export type BasketLine =
  | { key: string; kind: 'product'; product: StockItem; quantity: number; amountCents: number }
  | { key: string; kind: 'fabric'; roll: Roll; lengthCm: number; amountCents: number }

export interface Basket {
  lines: BasketLine[]
  customer: Customer | null
  walkInName: string
}

const EMPTY: Basket = { lines: [], customer: null, walkInName: '' }

/**
 * The sale being put together. Kept outside the Sell screen so looking something up on another
 * tab, or a phone call, doesn't lose it. Not saved to the device: a reload starts a fresh sale.
 */
let state: Basket = EMPTY
const listeners = new Set<() => void>()

function set(next: Basket) {
  state = next
  listeners.forEach((l) => l())
}

export const basket = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  saveLine(line: BasketLine) {
    const exists = state.lines.some((l) => l.key === line.key)
    set({ ...state, lines: exists ? state.lines.map((l) => (l.key === line.key ? line : l)) : [...state.lines, line] })
  },
  removeLine(key: string) {
    set({ ...state, lines: state.lines.filter((l) => l.key !== key) })
  },
  setCustomer(customer: Customer | null) {
    set({ ...state, customer })
  },
  setWalkInName(walkInName: string) {
    set({ ...state, walkInName })
  },
  clear() {
    set(EMPTY)
  },
}

export function useBasket(): Basket {
  return useSyncExternalStore(basket.subscribe, basket.get)
}

let seq = 0
export const newLineKey = () => `l${++seq}`

export const basketTotal = (lines: BasketLine[]) => lines.reduce((sum, l) => sum + l.amountCents, 0)

/** Pieces of each product already in the basket, so the list shows what is really left. */
export function quantitiesInBasket(lines: BasketLine[]): Map<number, number> {
  const m = new Map<number, number>()
  for (const l of lines) if (l.kind === 'product') m.set(l.product.id, (m.get(l.product.id) ?? 0) + l.quantity)
  return m
}

export const lineTitle = (l: BasketLine) => (l.kind === 'product' ? l.product.name : (l.roll.fabric?.display_name ?? `Roll ${l.roll.tag}`))

export const productTitle = (p: StockItem) => [p.colour?.name, p.variant].filter(Boolean).join(' · ') || p.name

/** "per metre" and friends, for products that don't track stock. */
export function unitNote(unit: string) {
  if (unit === 'm') return 'per metre'
  if (unit === 'set') return 'per set'
  if (unit === 'piece' || unit === 'pcs') return 'each'
  return `per ${unit}`
}
