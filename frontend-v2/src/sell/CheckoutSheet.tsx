import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import type { Sale } from '../api/types'
import { Button } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { formatKes } from '../lib/units'
import type { Basket, BasketLine } from './basket'
import { PaymentFields, RecordButton } from './PaymentFields'
import { SaleLines } from './SaleLines'
import { usePayment } from './usePayment'

/**
 * The phone flow after the basket is built: first check the items, then take payment.
 * Two steps in one sheet, so a mistake in the basket is one tap away.
 */
export function CheckoutSheet({
  sale,
  onEdit,
  onRemove,
  onPickCustomer,
  onClose,
  onRecorded,
}: {
  sale: Basket
  onEdit: (l: BasketLine) => void
  onRemove: (key: string) => void
  onPickCustomer: () => void
  onClose: () => void
  onRecorded: (sale: Sale) => void
}) {
  const [step, setStep] = useState<'basket' | 'payment'>('basket')
  const payment = usePayment(sale, onRecorded)
  const { lines, customer, walkInName } = sale
  const total = payment.total
  const who = customer ? `${customer.name}${customer.stall ? ` · ${customer.stall}` : ''}` : walkInName.trim() || 'Walk-in customer'

  if (step === 'basket') {
    return (
      <Sheet
        onClose={onClose}
        title="Review sale"
        description={`${who} · ${formatKes(total)}`}
        footer={
          <Button block disabled={lines.length === 0} onClick={() => setStep('payment')}>
            Continue to payment
          </Button>
        }
      >
        <div className="grid gap-3">
          <SaleLines lines={lines} total={total} onEdit={onEdit} onRemove={onRemove} />
          <p className="px-1 text-center text-[13px] text-ink-muted">Tap an item to change the quantity or the agreed price.</p>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet onClose={onClose} title="Payment" description={`${who} · ${formatKes(total)}`} footer={<RecordButton payment={payment} formId="payment-form" />}>
      <div className="grid gap-4">
        <Button variant="ghost" className="min-h-10 justify-self-start px-2" onClick={() => setStep('basket')}>
          <ChevronLeft className="size-5" aria-hidden />
          Back to items
        </Button>
        <PaymentFields payment={payment} sale={sale} formId="payment-form" onPickCustomer={onPickCustomer} />
      </div>
    </Sheet>
  )
}
