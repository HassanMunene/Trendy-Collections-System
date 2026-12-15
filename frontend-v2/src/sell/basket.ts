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
  /** One more of a product at the asking price; starts a line if it is not in the sale yet. */
  addOne(product: StockItem) {
    const ask = product.price_cents ?? 0
    const line = state.lines.find((l) => l.kind === 'product' && l.product.id === product.id)
    if (line && line.kind === 'product') {
      set({
        ...state,
        lines: state.lines.map((l) => (l.key === line.key ? { ...line, quantity: line.quantity + 1, amountCents: line.amountCents + ask } : l)),
      })
    } else {
      set({ ...state, lines: [...state.lines, { key: newLineKey(), kind: 'product', product, quantity: 1, amountCents: ask }] })
    }
  },
  /** One less of a product at the asking price; removes the line at zero. */
  removeOne(product: StockItem) {
    const ask = product.price_cents ?? 0
    const line = state.lines.find((l) => l.kind === 'product' && l.product.id === product.id)
    if (!line || line.kind !== 'product') return
    if (line.quantity <= 1) {
      set({ ...state, lines: state.lines.filter((l) => l.key !== line.key) })
    } else {
      set({
        ...state,
        lines: state.lines.map((l) => (l.key === line.key ? { ...line, quantity: line.quantity - 1, amountCents: Math.max(0, line.amountCents - ask) } : l)),
      })
    }
  },
  /** Removes the last cut taken from a roll; other rolls and products stay. */
  removeLastFabric(roll: Roll) {
    const line = [...state.lines].reverse().find((l) => l.kind === 'fabric' && l.roll.id === roll.id)
    if (!line) return
    set({ ...state, lines: state.lines.filter((l) => l.key !== line.key) })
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

/** Centimetres of each roll already in the basket, so the list shows what is really left. */
export function metresInBasket(lines: BasketLine[]): Map<number, number> {
  const m = new Map<number, number>()
  for (const l of lines) if (l.kind === 'fabric') m.set(l.roll.id, (m.get(l.roll.id) ?? 0) + l.lengthCm)
  return m
}

export const rollTitle = (roll: Roll) => roll.fabric?.display_name ?? `Roll ${roll.tag}`

export const lineTitle = (l: BasketLine) => (l.kind === 'product' ? l.product.name : rollTitle(l.roll))

export const productTitle = (p: StockItem) => [p.colour?.name, p.variant].filter(Boolean).join(' · ') || p.name

/** "per metre" and friends, for products that don't track stock. */
export function unitNote(unit: string) {
  if (unit === 'm') return 'per metre'
  if (unit === 'set') return 'per set'
  if (unit === 'piece' || unit === 'pcs') return 'each'
  return `per ${unit}`
}
