import { useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { PermissionInfo, RolePermissionRole } from '../api/types'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Field, Input, Textarea } from '../components/ui'
import { Sheet } from '../layout/Sheet'

const refresh = (qc: ReturnType<typeof useQueryClient>) => Promise.all([qc.invalidateQueries({ queryKey: ['role-permissions'] }), qc.invalidateQueries({ queryKey: ['roles'] })])
const sorted = (v: string[]) => JSON.stringify([...v].sort())

function PermissionList({ permissions, selected, onToggle }: { permissions: PermissionInfo[]; selected: string[]; onToggle: (key: string) => void }) {
  return (
    <fieldset className="overflow-hidden rounded-2xl bg-white">
      <legend className="sr-only">What this role may do</legend>
      {permissions.map((p) => (
        <label key={p.key} className="flex min-h-14 cursor-pointer items-start gap-3 border-b border-line-soft px-4 py-3 last:border-b-0 active:bg-blush-100">
          <input type="checkbox" checked={selected.includes(p.key)} onChange={() => onToggle(p.key)} className="mt-0.5 size-5 shrink-0 accent-rose" />
          <span>
            <span className="block text-[15px] font-semibold text-plum">{p.label}</span>
            <span className="block text-[13px] text-ink-muted">{p.description}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}

/** Tick what a role may do. The owner role can't be limited; custom roles can be renamed or deleted. */
export function RoleSheet({ role, permissions, onClose }: { role: RolePermissionRole; permissions: PermissionInfo[]; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [selected, setSelected] = useState(role.permissions)
  const [label, setLabel] = useState(role.label)
  const [description, setDescription] = useState(role.description)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const assignable = permissions.filter((p) => p.assignable)
  const ownerOnly = permissions.filter((p) => !p.assignable)
  const permsDirty = sorted(selected) !== sorted(role.permissions)
  const detailsDirty = !role.builtin && (label.trim() !== role.label || description.trim() !== role.description)
  const toggle = (key: string) => setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]))

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      if (detailsDirty) await api.updateRole(role.key, { label: label.trim(), description: description.trim() })
      if (permsDirty) await api.updateRolePermissions(role.key, selected)
      await refresh(qc)
      toast.success(`${label.trim()} saved. People in this role see the change within seconds.`)
      onClose()
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await api.deleteRole(role.key)
      await refresh(qc)
      toast.success(`${role.label} deleted.`)
      onClose()
    } catch (err) {
      setProblem(toProblem(err))
      setBusy(false)
    }
  }

  if (confirmDelete) {
    return (
      <Sheet
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${role.label}?`}
        description="This removes the role and its permissions for good. It can't be undone."
        footer={
          <Button block variant="danger" busy={busy} onClick={remove}>
            Delete role
          </Button>
        }
      >
        {problem && <ErrorNotice problem={problem} />}
      </Sheet>
    )
  }

  return (
    <Sheet
      onClose={onClose}
      title={role.label}
      description={role.locked ? 'The owner role always has full access.' : 'Tick what people in this role may do.'}
      footer={
        role.locked ? undefined : (
          <Button type="submit" form="role-form" busy={busy} block disabled={!permsDirty && !detailsDirty}>
            Save changes
          </Button>
        )
      }
    >
      <form id="role-form" onSubmit={save} className="grid gap-4" noValidate>
        {!role.builtin && !role.locked && (
          <>
            <Field label="Role name" error={problem?.fields.label}>
              {(a) => <Input {...a} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} />}
            </Field>
            <Field label="What it is for" error={problem?.fields.description} hint="Optional">
              {(a) => <Textarea {...a} rows={2} maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} />}
            </Field>
          </>
        )}
        {role.locked ? (
          <ul className="overflow-hidden rounded-2xl bg-white">
            {permissions.map((p) => (
              <li key={p.key} className="flex items-start gap-3 border-b border-line-soft px-4 py-3 last:border-b-0">
                <Check className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
                <span className="text-[15px] font-semibold text-plum">{p.label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <PermissionList permissions={assignable} selected={selected} onToggle={toggle} />
            <p className="px-1 text-[12px] text-ink-muted">Owners only: {ownerOnly.map((p) => p.label).join(', ')}.</p>
          </>
        )}
        {problem && Object.keys(problem.fields).length === 0 && <ErrorNotice problem={problem} />}
        {!role.builtin && !role.locked && (
          <div className="mt-2 text-center">
            <Button type="button" variant="ghost" className="text-danger" disabled={role.members > 0} onClick={() => setConfirmDelete(true)}>
              Delete this role
            </Button>
            {role.members > 0 && <p className="text-[12px] text-ink-muted">Move the {role.members === 1 ? 'person' : `${role.members} people`} in it to another role first.</p>}
          </div>
        )}
      </form>
    </Sheet>
  )
}

export function NewRoleSheet({ permissions, onClose }: { permissions: PermissionInfo[]; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [label, setLabel] = useState('')
  const [description, setDescription] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ApiProblem | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      await api.createRole({ label: label.trim(), description: description.trim(), permissions: selected })
      await refresh(qc)
      toast.success(`${label.trim()} created. Give it to someone under People.`)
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
      title="New role"
      description="Name the job, then tick what it may do."
      footer={
        <Button type="submit" form="new-role-form" busy={busy} block disabled={!label.trim()}>
          Create role
        </Button>
      }
    >
      <form id="new-role-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Role name" error={problem?.fields.label} hint="e.g. Stock keeper, Delivery">
          {(a) => <Input {...a} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} />}
        </Field>
        <Field label="What it is for" error={problem?.fields.description} hint="Optional">
          {(a) => <Textarea {...a} rows={2} maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
        <PermissionList permissions={permissions} selected={selected} onToggle={(key) => setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]))} />
        {problem && Object.keys(problem.fields).length === 0 && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
