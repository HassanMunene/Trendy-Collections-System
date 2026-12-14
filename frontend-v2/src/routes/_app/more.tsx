import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { LogOut, ScrollText, Truck, UserCog } from 'lucide-react'
import { api } from '../../api/endpoints'
import { ME_KEY, useCurrentUser } from '../../auth/useMe'
import { Avatar } from '../../components/Avatar'
import { ButtonRow, LinkRow, ListSection, RowIcon } from '../../components/List'
import { moreSections, sectionsFor } from '../../layout/navigation'
import { Screen } from '../../layout/Screen'
import { useWide } from '../../layout/useWide'

export const Route = createFileRoute('/_app/more')({ component: More })

/** Everything that is not on the bottom bar, plus settings and signing out. */
function More() {
  const me = useCurrentUser()
  const wide = useWide()
  const qc = useQueryClient()
  const navigate = useNavigate()
  // On a laptop every section is already in the side rail.
  const sections = wide ? [] : moreSections(sectionsFor(me.permissions))
  const p = me.permissions

  async function signOut() {
    await api.logout().catch(() => {})
    qc.clear()
    qc.setQueryData(ME_KEY, null)
    await navigate({ to: '/login', replace: true })
  }

  return (
    <Screen title="More">
      <ListSection>
        <LinkRow
          to="/account"
          leading={<Avatar name={me.name} url={me.avatar_url} size={48} />}
          title={me.name}
          subtitle={`${me.is_superadmin ? 'Superadmin' : me.role_label} · My account`}
        />
      </ListSection>

      {sections.length > 0 && (
        <ListSection title="Shop">
          {sections.map((s) => (
            <LinkRow key={s.key} to={s.to} leading={<RowIcon>{<s.icon className="size-5" />}</RowIcon>} title={s.label} />
          ))}
        </ListSection>
      )}

      {(p.manage_staff || p.manage_catalogue || p.view_audit) && (
        <ListSection title="Settings">
          {p.manage_staff && <LinkRow to="/settings/staff" leading={<RowIcon><UserCog className="size-5" /></RowIcon>} title="Staff and roles" />}
          {p.manage_catalogue && <LinkRow to="/settings/suppliers" leading={<RowIcon><Truck className="size-5" /></RowIcon>} title="Suppliers" />}
          {p.view_audit && <LinkRow to="/settings/audit" leading={<RowIcon><ScrollText className="size-5" /></RowIcon>} title="Audit log" />}
        </ListSection>
      )}

      <ListSection>
        <ButtonRow onClick={signOut} chevron={false} leading={<RowIcon tone="danger"><LogOut className="size-5" /></RowIcon>} title={<span className="text-danger">Sign out</span>} subtitle="Do this before handing the phone or computer to someone else" />
      </ListSection>
    </Screen>
  )
}
