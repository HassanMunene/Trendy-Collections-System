import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { StockItem } from '../api/types'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Field, Input, Notice } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { quantityLabel } from '../lib/units'
import { refreshStock } from './invalidate'

/** Goods bought in ready-made (add stock), or a shelf count that doesn't match (correct count). */
export function StockChangeSheet({ item, mode, onClose }: { item: StockItem; mode: 'receive' | 'count'; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const f = problem?.fields ?? {}
  const isCount = mode === 'count'

  async function submit(e: FormEvent) {
    e.preventDefault()
    setProblem(null)
    const n = Number(value)
    if (!value.trim() || !Number.isInteger(n) || n < (isCount ? 0 : 1)) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: { [isCount ? 'counted' : 'quantity']: 'Enter a whole number.' } })
      return
    }
    if (isCount && !note.trim()) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: { reason: 'Say why the count is different.' } })
      return
    }
    setBusy(true)
    try {
      const saved = isCount ? await api.countItem(item.id, { counted: n, reason: note.trim() }) : await api.restockItem(item.id, { quantity: n, note: note.trim() })
      refreshStock(qc)
      toast.success(`${saved.name}: ${quantityLabel(saved.quantity, saved.unit)} now.`)
      onClose()
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      onClose={onClose}
      title={isCount ? 'Correct the count' : 'Add stock'}
      description={`${item.name} · ${quantityLabel(item.quantity, item.unit)} now`}
      footer={
        <Button type="submit" form="stock-change-form" busy={busy} block>
          Save
        </Button>
      }
    >
      <form id="stock-change-form" onSubmit={submit} className="grid gap-4" noValidate>
        {!isCount && item.is_product && (
          <Notice>
            For goods bought in ready-made. Curtains and cases sewn in the shop are added from <strong>Workroom</strong>, so the fabric comes off its roll too.
          </Notice>
        )}
        <Field label={isCount ? 'How many are really there?' : 'How many came in?'} error={isCount ? f.counted : f.quantity}>
          {(a) => <Input {...a} type="number" inputMode="numeric" min={0} step={1} value={value} onChange={(e) => setValue(e.target.value)} />}
        </Field>
        <Field label={isCount ? 'Why is it different?' : 'Note'} error={f.reason ?? f.note} hint={isCount ? 'Kept in the history with your name.' : 'Optional, e.g. supplier'}>
          {(a) => <Input {...a} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        {problem && !Object.keys(f).length && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
