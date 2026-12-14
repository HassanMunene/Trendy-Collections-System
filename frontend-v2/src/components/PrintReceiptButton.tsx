import { Printer } from 'lucide-react'
import { useState } from 'react'
import type { Sale } from '../api/types'
import { useWide } from '../layout/useWide'
import { printReceipt } from '../lib/receipt'
import { Button } from './ui'

/**
 * Prints on the counter computer's 80 mm receipt printer. Phones have no receipt printer (their
 * print screen only offers "Save as PDF"), so the button only shows on a computer-sized screen.
 */
export function PrintReceiptButton({ sale, copy = false, block = false }: { sale: Sale; copy?: boolean; block?: boolean }) {
  const computer = useWide()
  const [busy, setBusy] = useState(false)
  if (!computer) return null
  return (
    <Button
      variant="secondary"
      busy={busy}
      block={block}
      onClick={async () => {
        setBusy(true)
        try {
          await printReceipt(sale, { copy })
        } finally {
          setBusy(false)
        }
      }}
    >
      {!busy && <Printer className="size-5" aria-hidden />}
      {copy ? 'Print copy' : 'Print receipt'}
    </Button>
  )
}
