import { CircleCheck } from 'lucide-react'
import type { Sale } from '../api/types'
import { PrintReceiptButton } from '../components/PrintReceiptButton'
import { Button } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { formatKes, formatMetres, quantityLabel } from '../lib/units'

/** The sale is in the book. Print the receipt (on the counter computer) and serve the next person. */
export function SaleDoneSheet({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  return (
    <Sheet
      onClose={onClose}
      title={`Sale ${sale.number}`}
      description={sale.customer ? sale.customer.name : sale.customer_name || 'Walk-in customer'}
      footer={
        <div className="grid gap-2">
          <PrintReceiptButton sale={sale} block />
          <Button onClick={onClose} block>
            Next customer
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        <div className="flex flex-col items-center py-2 text-center">
          <CircleCheck className="size-14 text-success" aria-hidden />
          <p className="tabular mt-2 text-[30px] leading-tight font-bold text-plum">{formatKes(sale.total_cents)}</p>
          <p className="text-[14px] text-ink-muted">Recorded in the day book</p>
        </div>
        <ul className="divide-y divide-line-soft overflow-hidden rounded-2xl bg-white">
          {sale.lines?.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 px-4 py-3">
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-plum">{l.description}</span>
                <span className="text-[13px] text-ink-muted">{l.kind === 'fabric' ? formatMetres(l.length_cm) : quantityLabel(l.quantity ?? 0, l.unit)}</span>
              </span>
              <span className="tabular text-[15px] font-semibold">{formatKes(l.total_cents)}</span>
            </li>
          ))}
          {sale.payments?.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 px-4 py-3 text-[14px] text-ink-muted">
              <span>
                {p.method_label}
                {p.mpesa_code && <span className="tabular"> · {p.mpesa_code}</span>}
              </span>
              <span className="tabular">{formatKes(p.amount_cents)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  )
}
