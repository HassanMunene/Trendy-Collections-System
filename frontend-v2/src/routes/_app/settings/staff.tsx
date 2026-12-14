import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { toProblem } from '../../../api/client'
import { api } from '../../../api/endpoints'
import type { RolePermissionRole, StaffUser } from '../../../api/types'
import { useCurrentUser } from '../../../auth/useMe'
import { Avatar } from '../../../components/Avatar'
import { Segmented } from '../../../components/Choice'
import { ButtonRow, DetailRow, ListSection } from '../../../components/List'
import { Button, ErrorNotice, IconButton, Loading, Pill } from '../../../components/ui'
import { Screen } from '../../../layout/Screen'
import { Sheet } from '../../../layout/Sheet'
import { formatDateTime, formatPhone } from '../../../lib/units'
import { NewRoleSheet, RoleSheet } from '../../../settings/RoleSheets'
import { STAFF_KEY } from '../../../settings/keys'
import { ResetPinSheet, StaffFormSheet, SwitchSheet } from '../../../settings/StaffSheets'

export const Route = createFileRoute('/_app/settings/staff')({
  validateSearch: (s: Record<string, unknown>): { tab?: 'roles' } => ({ tab: s.tab === 'roles' ? 'roles' : undefined }),
  component: StaffScreen,
})

/** Who can sign in, with which role, and what each role may do. */
function StaffScreen() {
  const { tab } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const [adding, setAdding] = useState(false)

  return (
    <Screen
      title="Staff and roles"
      back="/more"
      actions={
        <IconButton label={tab === 'roles' ? 'New role' : 'Add a staff member'} onClick={() => setAdding(true)}>
          <Plus className="size-6" />
        </IconButton>
      }
      toolbar={
        <Segmented
          label="What to show"
          value={tab ?? 'people'}
          onChange={(t) => void navigate({ search: t === 'roles' ? { tab: 'roles' } : {}, replace: true })}
          options={[
            { key: 'people', label: 'People' },
            { key: 'roles', label: 'Roles' },
          ]}
        />
      }
    >
      {tab === 'roles' ? <Roles adding={adding} onDoneAdding={() => setAdding(false)} /> : <People />}
      {adding && tab !== 'roles' && <StaffFormSheet existing={null} onClose={() => setAdding(false)} />}
    </Screen>
  )
}

type Action = 'edit' | 'pin' | 'switch'

function People() {
  const me = useCurrentUser()
  const staff = useQuery({ queryKey: STAFF_KEY, queryFn: api.staff })
  const [openId, setOpenId] = useState<number | null>(null)
  const [action, setAction] = useState<{ user: StaffUser; kind: Action } | null>(null)
  const list = staff.data ?? []
  const open = list.find((u) => u.id === openId) ?? null
  const active = list.filter((u) => u.active)
  const off = list.filter((u) => !u.active)

  const row = (u: StaffUser) => (
    <ButtonRow
      key={u.id}
      onClick={() => setOpenId(u.id)}
      leading={<Avatar name={u.name} url={u.avatar_url} size={44} />}
      title={
        <span className="flex items-center gap-2">
          <span className="truncate">{u.name}</span>
          {u.id === me.id && <Pill tone="success">You</Pill>}
        </span>
      }
      subtitle={`${u.is_superadmin ? 'Superadmin' : u.role_label} · ${formatPhone(u.phone)}`}
      trailing={u.must_change_pin && u.active ? <Pill tone="warn">Temp PIN</Pill> : undefined}
    />
  )

  return (
    <>
      {staff.error && <ErrorNotice problem={toProblem(staff.error)} onRetry={() => staff.refetch()} />}
      {staff.isLoading && <Loading />}
      {active.length > 0 && <ListSection title={`Can sign in · ${active.length}`}>{active.map(row)}</ListSection>}
      {off.length > 0 && <ListSection title={`Switched off · ${off.length}`}>{off.map(row)}</ListSection>}

      {open && !action && (
        <Sheet onClose={() => setOpenId(null)} title={open.name} description={open.is_superadmin ? 'Superadmin' : open.role_label}>
          <ListSection>
            <DetailRow label="Phone">{formatPhone(open.phone)}</DetailRow>
            <DetailRow label="Status">{open.active ? (open.must_change_pin ? 'On a temporary PIN' : 'Can sign in') : 'Switched off'}</DetailRow>
            <DetailRow label="Last signed in">{open.last_login_at ? formatDateTime(open.last_login_at) : 'Never'}</DetailRow>
          </ListSection>
          <div className="grid gap-2">
            <Button variant="secondary" onClick={() => setAction({ user: open, kind: 'edit' })}>
              Edit details
            </Button>
            {open.id !== me.id && (
              <Button variant="secondary" onClick={() => setAction({ user: open, kind: 'pin' })}>
                Reset PIN
              </Button>
            )}
            {open.id !== me.id && !open.is_superadmin && (
              <Button variant="ghost" className={open.active ? 'text-danger' : undefined} onClick={() => setAction({ user: open, kind: 'switch' })}>
                {open.active ? 'Switch off' : 'Switch back on'}
              </Button>
            )}
            {open.id === me.id && <p className="text-center text-[13px] text-ink-muted">Change your own PIN from My account.</p>}
          </div>
        </Sheet>
      )}
      {action?.kind === 'edit' && <StaffFormSheet existing={action.user} onClose={() => setAction(null)} />}
      {action?.kind === 'pin' && <ResetPinSheet user={action.user} onClose={() => setAction(null)} />}
      {action?.kind === 'switch' && <SwitchSheet user={action.user} onClose={() => setAction(null)} />}
    </>
  )
}

function Roles({ adding, onDoneAdding }: { adding: boolean; onDoneAdding: () => void }) {
  const data = useQuery({ queryKey: ['role-permissions'], queryFn: api.rolePermissions })
  const [open, setOpen] = useState<RolePermissionRole | null>(null)
  if (data.isLoading) return <Loading />
  if (!data.data) return <ErrorNotice problem={toProblem(data.error)} onRetry={() => data.refetch()} />
  const { roles, permissions } = data.data
  const assignable = permissions.filter((p) => p.assignable)

  return (
    <>
      <p className="mb-4 px-1 text-[14px] text-ink-muted">Each role sets what its people may do. Managing staff and reading the audit log stay with owners.</p>
      <ListSection>
        {roles.map((r) => (
          <ButtonRow
            key={r.key}
            onClick={() => setOpen(r)}
            title={r.label}
            subtitle={`${r.members === 1 ? '1 person' : `${r.members} people`} · ${r.locked ? 'Full access' : `${r.permissions.length} of ${assignable.length} permissions`}`}
            trailing={!r.builtin ? <Pill tone="muted">Custom</Pill> : undefined}
          />
        ))}
      </ListSection>
      {open && <RoleSheet key={open.key} role={open} permissions={permissions} onClose={() => setOpen(null)} />}
      {adding && <NewRoleSheet permissions={assignable} onClose={onDoneAdding} />}
    </>
  )
}
