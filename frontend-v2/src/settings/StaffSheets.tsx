import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { StaffUser } from '../api/types'
import { isEasyPin } from '../auth/pin'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Field, Input, Notice, Select } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { normalizePhone } from '../lib/phone'
import { formatPhone } from '../lib/units'
import { PinField } from './PinField'
import { pinProblem } from './pin'
import { STAFF_KEY } from './keys'

/** Add someone, or change their name, phone or role. New people get a temporary PIN to change on first sign-in. */
export function StaffFormSheet({ existing, onClose }: { existing: StaffUser | null; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const roles = useQuery({ queryKey: ['roles'], queryFn: api.roles })
  const [name, setName] = useState(existing?.name ?? '')
  const [phone, setPhone] = useState(existing ? formatPhone(existing.phone) : '')
  const [role, setRole] = useState(existing?.role ?? 'cashier')
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const f = problem?.fields ?? {}

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errors: Record<string, string> = {}
    if (!name.trim()) errors.name = 'Enter their name.'
    const normalized = normalizePhone(phone)
    if (!normalized) errors.phone = 'Enter a Kenyan mobile number, e.g. 0712 345 678'
    if (!existing) {
      const p = pinProblem(pin, isEasyPin)
      if (p) errors.pin = p
    }
    if (Object.keys(errors).length || !normalized) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: errors })
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      if (existing) {
        await api.updateStaff(existing.id, { name: name.trim(), phone: normalized, role })
        toast.success(`${name.trim()}'s details saved.`)
      } else {
        await api.createStaff({ name: name.trim(), phone: normalized, role, pin })
        toast.success(`${name.trim()} added. Tell them the PIN in person; they choose their own when they first sign in.`)
      }
      await qc.invalidateQueries({ queryKey: STAFF_KEY })
      void qc.invalidateQueries({ queryKey: ['role-permissions'] })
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
      title={existing ? `Edit ${existing.name}` : 'Add a staff member'}
      description={existing ? undefined : 'They sign in with this phone number and the PIN you set.'}
      footer={
        <Button type="submit" form="staff-form" busy={busy} block>
          {existing ? 'Save changes' : 'Add staff member'}
        </Button>
      }
    >
      <form id="staff-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Full name" error={f.name}>
          {(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />}
        </Field>
        <Field label="Phone number" error={f.phone} hint="What they type to sign in.">
          {(a) => <Input {...a} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" />}
        </Field>
        <Field label="Role" error={f.role} hint="What each role may do is under Roles.">
          {(a) => (
            <Select {...a} value={role} onChange={(e) => setRole(e.target.value)} disabled={roles.isLoading || existing?.is_superadmin}>
              {(roles.data ?? []).map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
              {!(roles.data ?? []).some((o) => o.key === role) && <option value={role}>{existing?.role_label ?? role}</option>}
            </Select>
          )}
        </Field>
        {!existing && <PinField label="Temporary PIN" value={pin} onChange={setPin} error={f.pin} hint="4 digits. They must change it when they first sign in." />}
        {existing?.must_change_pin && <Notice tone="warn">{existing.name} is still on a temporary PIN.</Notice>}
        {problem && Object.keys(f).length === 0 && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}

/** Forgotten PIN: set a temporary one. Also lifts a lock-out after too many wrong tries. */
export function ResetPinSheet({ user, onClose }: { user: StaffUser; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [pin, setPin] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ApiProblem | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const p = pinProblem(pin, isEasyPin)
    if (p || pin !== confirm) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: p ? { pin: p } : { pin_confirmation: 'The two PINs are different.' } })
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      await api.resetStaffPin(user.id, { pin, pin_confirmation: confirm })
      toast.success(`New PIN set for ${user.name}. They choose their own when they next sign in.`)
      void qc.invalidateQueries({ queryKey: STAFF_KEY })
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
      title={`New PIN for ${user.name}`}
      description="They are signed out everywhere and any lock-out is lifted. Tell them the PIN in person."
      footer={
        <Button type="submit" form="reset-pin-form" busy={busy} block disabled={!pin || !confirm}>
          Set PIN
        </Button>
      }
    >
      <form id="reset-pin-form" onSubmit={submit} className="grid gap-4" noValidate>
        <PinField label="Temporary PIN" value={pin} onChange={setPin} error={problem?.fields.pin} />
        <PinField label="Type it again" value={confirm} onChange={setConfirm} error={problem?.fields.pin_confirmation} />
        {problem && Object.keys(problem.fields).length === 0 && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}

/** Switching someone off signs them out everywhere; their history stays. */
export function SwitchSheet({ user, onClose }: { user: StaffUser; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const next = !user.active

  async function go() {
    setBusy(true)
    setProblem(null)
    try {
      await api.setStaffActive(user.id, next)
      toast.success(next ? `${user.name} can sign in again.` : `${user.name} is switched off and signed out everywhere.`)
      void qc.invalidateQueries({ queryKey: STAFF_KEY })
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
      title={next ? `Switch ${user.name} back on?` : `Switch off ${user.name}?`}
      description={next ? 'They can sign in again with their current PIN.' : 'They are signed out on every device and cannot sign in until you switch them back on. Their history and stock records stay.'}
      footer={
        <Button block variant={next ? 'primary' : 'danger'} busy={busy} onClick={go}>
          {next ? 'Switch on' : 'Switch off'}
        </Button>
      }
    >
      {problem && <ErrorNotice problem={problem} />}
    </Sheet>
  )
}
