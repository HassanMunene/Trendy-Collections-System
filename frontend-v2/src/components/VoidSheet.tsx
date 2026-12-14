import { useState, type FormEvent, type ReactNode } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { Sheet } from '../layout/Sheet'
import { Button, ErrorNotice, Field, Notice, Textarea } from './ui'

/** "Void this …?" with a required reason. The record stays, crossed out. */
export function VoidSheet({
  title,
  description,
  explanation,
  action = 'Void',
  onVoid,
  onClose,
}: {
  title: string
  description?: ReactNode
  explanation: ReactNode
  action?: string
  onVoid: (reason: string) => Promise<unknown>
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!reason.trim()) {
      setProblem({ status: 422, message: 'Give a reason.', fields: { reason: 'Say why this is being voided.' } })
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      await onVoid(reason.trim())
    } catch (err) {
      setProblem(toProblem(err))
      setBusy(false)
    }
  }

  return (
    <Sheet
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <Button type="submit" form="void-form" variant="danger" busy={busy} block>
          {action}
        </Button>
      }
    >
      <form id="void-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Notice>{explanation}</Notice>
        <Field label="Reason" error={problem?.fields.reason}>
          {(a) => <Textarea {...a} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Entered twice" />}
        </Field>
        {problem && !problem.fields.reason && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
