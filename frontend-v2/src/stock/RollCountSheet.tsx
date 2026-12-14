import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { Roll } from '../api/types'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Field, Textarea, UnitInput } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { cmToMetreInput, formatMetres, metresToCm } from '../lib/units'
import { refreshStock } from './invalidate'

/** Measure what is really on the roll. The old figure, the new one, your name and the reason are kept. */
export function RollCountSheet({ roll, onClose }: { roll: Roll; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [counted, setCounted] = useState(cmToMetreInput(roll.balance_cm))
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const countedCm = metresToCm(counted)
  const diff = countedCm !== null ? countedCm - roll.balance_cm : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    setProblem(null)
    const errors: Record<string, string> = {}
    if (countedCm === null) errors.counted_cm = 'Enter the measured length in metres, e.g. 42.5'
    else if (diff === 0) errors.counted_cm = `That's what the system already says (${formatMetres(roll.balance_cm)}).`
    if (!reason.trim()) errors.reason = 'Say why it is different, e.g. measured at stocktake.'
    if (Object.keys(errors).length || countedCm === null) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: errors })
      return
    }
    setBusy(true)
    try {
      const a = await api.adjustRoll(roll.id, { counted_cm: countedCm, reason: reason.trim() })
      refreshStock(qc)
      toast.success(`Roll ${roll.tag} corrected from ${formatMetres(a.before_cm)} to ${formatMetres(a.after_cm)}.`)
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
      title="Correct the length"
      description={`Roll ${roll.tag} · system says ${formatMetres(roll.balance_cm)}`}
      footer={
        <Button type="submit" form="roll-count-form" busy={busy} block>
          Save correction
        </Button>
      }
    >
      <form id="roll-count-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Field
          label="Measured length now"
          error={problem?.fields.counted_cm}
          hint={diff !== null && diff !== 0 ? <span className={diff < 0 ? 'font-semibold text-danger' : 'font-semibold text-success'}>{`${diff > 0 ? '+' : '−'}${formatMetres(Math.abs(diff))} compared with the system`}</span> : undefined}
        >
          {(a) => <UnitInput {...a} unit="m" value={counted} onChange={(e) => setCounted(e.target.value)} onFocus={(e) => e.target.select()} />}
        </Field>
        <Field label="Reason" error={problem?.fields.reason}>
          {(a) => <Textarea {...a} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Measured at month-end stocktake" />}
        </Field>
        {problem && !Object.keys(problem.fields).length && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
