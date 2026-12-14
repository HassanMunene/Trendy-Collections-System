import type { Sale } from '../api/types'
import { PAYMENT_METHODS } from './payments'
import { formatKes, formatMetres, quantityLabel } from './units'

/**
 * Receipts for an 80 mm thermal printer (72 mm printable), printed from the counter computer.
 *
 * The receipt is printed from a hidden iframe so it gets its own page size and styles and
 * never picks up the app's layout. On the counter PC the app shortcut has --kiosk-printing,
 * so print() goes straight to the default (receipt) printer without a dialog.
 */

const SHOP_NAME = 'Trendy Collections'
const SEND_MONEY = PAYMENT_METHODS.find((m) => m.key === 'send_money')?.hint ?? ''
const PAYBILL = PAYMENT_METHODS.find((m) => m.key === 'paybill')?.hint ?? ''

const printedAt = new Intl.DateTimeFormat('en-KE', {
  timeZone: 'Africa/Nairobi',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function esc(text: string | null | undefined): string {
  return (text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function row(left: string, right: string, className = ''): string {
  return `<div class="row ${className}"><span>${left}</span><span class="amt">${right}</span></div>`
}

export interface ReceiptOptions {
  /** A reprint (from the Day book) says COPY so it cannot pass as a second sale. */
  copy?: boolean
}

/** The whole receipt as a standalone HTML document. Pure, so it can be tested. */
export function receiptHtml(sale: Sale, { copy = false }: ReceiptOptions = {}): string {
  const customer = sale.customer
    ? `${sale.customer.name}${sale.customer.stall ? ` · ${sale.customer.stall}` : ''}`
    : sale.customer_name || ''

  const lines = (sale.lines ?? [])
    .map((l) => {
      const qty = l.kind === 'fabric' ? formatMetres(l.length_cm) : quantityLabel(l.quantity ?? 0, l.unit)
      const returned = l.returned_quantity > 0 ? `<div class="muted">${l.returned_quantity} returned</div>` : ''
      return `<div class="line"><div class="desc">${esc(l.description)}</div>${row(esc(qty), esc(formatKes(l.total_cents)))}${returned}</div>`
    })
    .join('')

  const payments = (sale.payments ?? [])
    .filter((p) => !p.voided)
    .map((p) => row(`${esc(p.method_label)}${p.mpesa_code ? ` <b>${esc(p.mpesa_code)}</b>` : ''}`, esc(formatKes(p.amount_cents))))
    .join('')

  const returns = (sale.returns ?? [])
    .map((r) => row(`Return ${esc(r.number)} (${esc(r.refund_label)})`, r.refund_cents > 0 ? esc(formatKes(-r.refund_cents)) : ''))
    .join('')

  const banner = sale.status === 'voided' ? '<div class="banner">VOIDED</div>' : copy ? '<div class="banner">COPY</div>' : ''

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Receipt ${esc(sale.number)}</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 4mm 4mm 8mm; width: 80mm; font: 12px/1.35 Arial, Helvetica, sans-serif; color: #000; }
  .center { text-align: center; }
  .shop { font-size: 17px; font-weight: bold; }
  .muted { font-size: 11px; }
  .banner { margin: 2mm 0; padding: 1mm; border: 2px solid #000; text-align: center; font-weight: bold; font-size: 14px; }
  hr { border: 0; border-top: 1px dashed #000; margin: 2mm 0; }
  .row { display: flex; justify-content: space-between; gap: 3mm; }
  .amt { white-space: nowrap; text-align: right; }
  .line { margin-bottom: 1.5mm; }
  .desc { font-weight: bold; }
  .total { font-size: 15px; font-weight: bold; }
</style></head>
<body>
  <div class="center">
    <div class="shop">${esc(SHOP_NAME)}</div>
    ${SEND_MONEY || PAYBILL ? `<div class="muted">${SEND_MONEY ? `Send money ${esc(SEND_MONEY)}` : ''}${SEND_MONEY && PAYBILL ? ' · ' : ''}${PAYBILL ? `Paybill ${esc(PAYBILL)}` : ''}</div>` : ''}
  </div>
  ${banner}
  <hr>
  ${row(`Sale <b>${esc(sale.number)}</b>`, sale.created_at ? esc(printedAt.format(new Date(sale.created_at))) : '')}
  ${customer ? `<div>Customer: ${esc(customer)}</div>` : ''}
  <hr>
  ${lines}
  <hr>
  ${row('TOTAL', esc(formatKes(sale.total_cents)), 'total')}
  ${payments ? `<hr>${payments}` : ''}
  ${returns ? `<hr>${returns}` : ''}
  <hr>
  ${sale.sold_by ? `<div>Served by ${esc(sale.sold_by.name)}</div>` : ''}
  <div class="center" style="margin-top:3mm">Thank you!</div>
</body></html>`
}

/** Print one receipt on the default printer. Resolves once the browser has handed it over. */
export function printReceipt(sale: Sale, options: ReceiptOptions = {}): Promise<void> {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe')
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
    let done = false
    const cleanup = () => {
      if (done) return
      done = true
      frame.remove()
      resolve()
    }
    frame.onload = () => {
      const win = frame.contentWindow
      if (!win) return cleanup()
      win.addEventListener('afterprint', () => setTimeout(cleanup, 0))
      win.focus()
      win.print()
      // Some browsers never fire afterprint for iframes; don't leave the frame behind.
      setTimeout(cleanup, 60_000)
    }
    frame.srcdoc = receiptHtml(sale, options)
    document.body.appendChild(frame)
  })
}
