import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { Fabric } from '../api/types'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Loading } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { useLookups } from '../lib/useLookups'
import { draftToFabricPayload, emptyFabricDraft, fabricToDraft, type FabricDraft } from './fabricDraft'
import { FabricFields } from './FabricFields'
import { refreshStock } from './invalidate'

/** A new fabric for the catalogue, or changes to one. Fabrics are never deleted, only hidden. */
export function FabricFormSheet({ fabric, onClose, onSaved }: { fabric?: Fabric; onClose: () => void; onSaved: (f: Fabric) => void }) {
  const lookups = useLookups()
  const qc = useQueryClient()
  const toast = useToast()
  const [draft, setDraft] = useState<FabricDraft>(() => (fabric ? fabricToDraft(fabric) : emptyFabricDraft))
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    const { payload, errors } = draftToFabricPayload(draft)
    if (Object.keys(errors).length) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: errors })
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const result = fabric ? await api.updateFabric(fabric.id, payload) : await api.createFabric(payload)
      qc.setQueryData(['fabric', result.id], result)
      refreshStock(qc)
      toast.success(fabric ? 'Fabric saved.' : `${result.display_name} added.`)
      onSaved(result)
    } catch (err) {
      setProblem(toProblem(err))
      setBusy(false)
    }
  }

  return (
    <Sheet
      onClose={onClose}
      title={fabric ? `Edit ${fabric.code}` : 'New fabric'}
      description={fabric ? 'Changes apply everywhere this fabric is used.' : 'Add its first roll afterwards with Receive.'}
      footer={
        <Button type="submit" form="fabric-form" busy={busy} block>
          {fabric ? 'Save changes' : 'Add fabric'}
        </Button>
      }
    >
      {lookups.isLoading && <Loading />}
      {lookups.error && <ErrorNotice problem={toProblem(lookups.error)} onRetry={() => lookups.refetch()} />}
      {lookups.data && (
        <form id="fabric-form" onSubmit={save} noValidate className="grid gap-4">
          <FabricFields draft={draft} onChange={setDraft} lookups={lookups.data} errors={problem?.fields ?? {}} />
          <ErrorNotice problem={problem} />
        </form>
      )}
    </Sheet>
  )
}
