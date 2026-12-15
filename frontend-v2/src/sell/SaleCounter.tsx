import type { Sale } from '../api/types'
import { formatKes, plural } from '../lib/units'
import type { Basket, BasketLine } from './basket'
import { CustomerCard } from './CustomerCard'
import { PaymentFields, RecordButton } from './PaymentFields'
import { SaleLines } from './SaleLines'
import { usePayment } from './usePayment'

/**
 * The laptop counter: the sale and its payment beside the product list.
 * The basket, the customer and the payment buttons stay in view while items are added.
 */
export function SaleCounter({
  sale,
  onEdit,
  onRemove,
  onPickCustomer,
  onRecorded,
}: {
  sale: Basket
  onEdit: (l: BasketLine) => void
  onRemove: (key: string) => void
  onPickCustomer: () => void
  onRecorded: (sale: Sale) => void
}) {
  const payment = usePayment(sale, onRecorded)
  const { lines } = sale
  const items = lines.length
  const total = payment.total

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line-soft bg-white px-5 py-3.5">
        <h2 className="text-[18px] leading-tight font-bold text-plum">This sale</h2>
        <p className="text-[13px] text-ink-muted">{items ? `${plural(items, 'item')} · ${formatKes(total)}` : 'No items yet'}</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div className="mx-auto grid max-w-xl gap-4">
          <CustomerCard onPick={onPickCustomer} />
          {items === 0 ? (
            <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-[14px] text-ink-muted">
              Tap <span className="font-bold text-rose">+</span> on a product on the left to add it to this sale.
            </div>
          ) : (
            <>
              <SaleLines lines={lines} total={total} onEdit={onEdit} onRemove={onRemove} />
              <PaymentFields payment={payment} sale={sale} formId="counter-form" onPickCustomer={onPickCustomer} />
            </>
          )}
        </div>
      </div>

      {items > 0 && (
        <div className="shrink-0 border-t border-line-soft bg-white px-5 py-3">
          <div className="mx-auto max-w-xl">
            <RecordButton payment={payment} formId="counter-form" />
          </div>
        </div>
      )}
    </div>
  )
}
