import { describe, expect, it } from 'vitest'
import type { Sale } from '../api/types'
import { receiptHtml } from './receipt'

const sale: Sale = {
  id: 1,
  number: 'S-000123',
  customer: null,
  customer_name: '',
  total_cents: 470000,
  note: '',
  status: 'posted',
  sold_by: { id: 2, name: 'Wanjiru' },
  voided_by: null,
  voided_at: null,
  void_reason: '',
  created_at: '2026-12-14T10:30:00+03:00',
  lines: [
    { id: 1, kind: 'product', stock_item_id: 5, roll_id: null, description: 'Window curtain, grey', quantity: 2, length_cm: null, unit: 'set', asking_unit_cents: 2500_00, asking_total_cents: 5000_00, total_cents: 4400_00, returned_quantity: 0 },
    { id: 2, kind: 'fabric', stock_item_id: null, roll_id: 9, description: 'Sheer, white', quantity: null, length_cm: 150, unit: 'm', asking_unit_cents: null, asking_total_cents: null, total_cents: 300_00, returned_quantity: 0 },
  ],
  payments: [
    { id: 1, method: 'send_money', method_label: 'Send money', amount_cents: 4000_00, mpesa_code: 'SLK4H7XQ2P', voided: false },
    { id: 2, method: 'cash', method_label: 'Cash', amount_cents: 700_00, mpesa_code: null, voided: false },
    { id: 3, method: 'cash', method_label: 'Cash', amount_cents: 999_00, mpesa_code: null, voided: true },
  ],
}

describe('receiptHtml', () => {
  it('shows the sale, its lines, total, payments and who served', () => {
    const html = receiptHtml(sale)
    expect(html).toContain('S-000123')
    expect(html).toContain('Window curtain, grey')
    expect(html).toContain('2 sets')
    expect(html).toContain('1.50 m')
    expect(html).toContain('KES 4,700')
    expect(html).toContain('SLK4H7XQ2P')
    expect(html).toContain('Served by Wanjiru')
    expect(html).toContain('size: 80mm auto')
  })

  it('leaves voided payments off', () => {
    expect(receiptHtml(sale)).not.toContain('KES 999')
  })

  it('marks reprints and voided sales so they cannot pass as a new sale', () => {
    expect(receiptHtml(sale)).not.toContain('COPY')
    expect(receiptHtml(sale, { copy: true })).toContain('COPY')
    expect(receiptHtml({ ...sale, status: 'voided' }, { copy: true })).toContain('VOIDED')
  })

  it('escapes text staff typed', () => {
    const html = receiptHtml({ ...sale, customer_name: '<script>x</script>' })
    expect(html).not.toContain('<script>x')
    expect(html).toContain('&lt;script&gt;x')
  })
})
