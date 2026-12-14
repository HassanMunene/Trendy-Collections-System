import { useState } from 'react'
import type { Sale } from '../api/types'
import { printReceipt } from '../lib/receipt'
import { useCanPrintReceipts } from '../lib/useCanPrintReceipts'
import { Button } from './ui'

/** Prints the receipt on the counter computer's receipt printer; renders nothing on phones. */
export function PrintReceiptButton({ sale, copy = false, className }: { sale: Sale; copy?: boolean; className?: string }) {
  const canPrint = useCanPrintReceipts()
  const [busy, setBusy] = useState(false)
  if (!canPrint) return null
  return (
    <Button
      type="button"
      variant="secondary"
      busy={busy}
      className={className}
      onClick={async () => {
        setBusy(true)
        try {
          await printReceipt(sale, { copy })
        } finally {
          setBusy(false)
        }
      }}
    >
      {copy ? 'Print copy' : 'Print receipt'}
    </Button>
  )
}
