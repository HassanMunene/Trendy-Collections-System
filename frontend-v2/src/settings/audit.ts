import type { AuditEvent } from '../api/types'
import { formatKes, formatMetres } from '../lib/units'

const ACTION_LABELS: Record<string, string> = {
  'auth.login': 'Signed in',
  'auth.logout': 'Signed out',
  'auth.pin_changed': 'Changed own PIN',
  'staff.created': 'Staff member added',
  'staff.updated': 'Staff details changed',
  'staff.pin_reset': 'Staff PIN reset',
  'staff.activated': 'Staff switched on',
  'staff.deactivated': 'Staff switched off',
  'staff.superadmin_created': 'Superadmin created',
  'role.created': 'Role created',
  'role.updated': 'Role details changed',
  'role.deleted': 'Role deleted',
  'role.permissions_updated': 'Role permissions changed',
  'fabric.created': 'Fabric added',
  'fabric.updated': 'Fabric changed',
  'catalogue.term_created': 'Catalogue option added',
  'product.created': 'Product added',
  'product.updated': 'Product changed',
  'product_category.created': 'Product kind added',
  'roll.received': 'Roll received',
  'roll.adjusted': 'Roll length corrected',
  'stock_item.received': 'Supply received',
  'stock_item.restocked': 'Stock added',
  'stock_item.adjusted': 'Count corrected',
  'supplier.created': 'Supplier added',
  'supplier.updated': 'Supplier changed',
  'customer.created': 'Customer added',
  'customer.updated': 'Customer changed',
  'sale.recorded': 'Sale',
  'sale.voided': 'Sale voided',
  'sale.returned': 'Goods returned',
  'expense.recorded': 'Expense',
  'expense.voided': 'Expense voided',
  'account_payment.recorded': 'Debt payment',
  'account_payment.voided': 'Debt payment voided',
  'day.closed': 'Cash counted',
  'order.taken': 'Order taken',
  'order.started': 'Order started',
  'order.ready': 'Order ready',
  'order.collected': 'Order collected',
  'order.payment': 'Order payment',
  'order.cancelled': 'Order cancelled',
  'approval.issued': 'Goods sent on approval',
  'approval.settled': 'Approval settled',
  'sewing.recorded': 'Sewing recorded',
  'profile.updated': 'Own profile updated',
  'profile.avatar_updated': 'Profile photo changed',
  'profile.avatar_removed': 'Profile photo removed',
}

/** Filters the server knows (AuditLogController::GROUPS). */
export const AUDIT_GROUPS = [
  { value: 'money', label: 'Sales and money' },
  { value: 'work', label: 'Orders and sewing' },
  { value: 'stock', label: 'Stock' },
  { value: 'catalogue', label: 'Fabrics and products' },
  { value: 'customers', label: 'Customers' },
  { value: 'suppliers', label: 'Suppliers' },
  { value: 'staff', label: 'Staff and roles' },
  { value: 'auth', label: 'Sign in and out' },
  { value: 'profile', label: 'Profiles' },
] as const

export const human = (key: string) => key.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
export const actionLabel = (action: string) => ACTION_LABELS[action] ?? human(action.replace('.', ' '))

/** The danger actions: things worth a second look. */
export const isSerious = (action: string) => /\.(voided|deleted|deactivated|pin_reset|adjusted|cancelled|permissions_updated)$/.test(action)

const text = (d: Record<string, unknown>, keys: string[]) => {
  for (const key of keys) {
    const v = d[key]
    if (typeof v === 'string' && v !== '') return v
    if (typeof v === 'number') return String(v)
  }
  return null
}

/** One line saying what happened, from the event's details. */
export function auditSummary(event: AuditEvent): string {
  const d = event.details
  switch (event.action) {
    case 'roll.adjusted':
      return `${formatMetres(Number(d.before_cm))} → ${formatMetres(Number(d.after_cm))}${d.reason ? ` · ${String(d.reason)}` : ''}`
    case 'roll.received':
      return [d.tag ? `Roll ${String(d.tag)}` : null, d.received_cm != null ? formatMetres(Number(d.received_cm)) : null].filter(Boolean).join(' · ')
    case 'stock_item.adjusted':
      return `${String(d.before)} → ${String(d.after)}${d.reason ? ` · ${String(d.reason)}` : ''}`
    case 'role.permissions_updated': {
      const after = (d.after as unknown[] | undefined) ?? []
      return `${text(d, ['role']) ?? 'Role'} · ${after.length} ${after.length === 1 ? 'permission' : 'permissions'}`
    }
    case 'fabric.updated':
    case 'staff.updated':
    case 'product.updated':
    case 'customer.updated':
    case 'profile.updated': {
      const changed = Object.keys((d.after as Record<string, unknown> | undefined) ?? {})
      return changed.length ? `${changed.map(human).join(', ')} changed` : 'Details changed'
    }
    default: {
      const amount = typeof d.amount_cents === 'number' ? formatKes(d.amount_cents) : typeof d.total_cents === 'number' ? formatKes(d.total_cents) : null
      const reason = text(d, ['reason'])
      return [text(d, ['number', 'label', 'tag', 'code', 'name', 'role']), amount, reason && `“${reason}”`].filter(Boolean).join(' · ')
    }
  }
}

/** A detail value, readable: metres, shillings, yes/no. */
export function detailText(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'number') {
    if (key.endsWith('_cm')) return formatMetres(value)
    if (key.endsWith('_cents') || key.endsWith('_cents_per_m')) return formatKes(value)
    return value.toLocaleString()
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.length ? value.map((v) => (typeof v === 'object' ? JSON.stringify(v) : String(v))).join(', ') : '—'
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    return entries.length ? entries.map(([k, v]) => `${human(k)}: ${detailText(k, v)}`).join('\n') : '—'
  }
  return String(value)
}
