import { createFileRoute } from '@tanstack/react-router'
import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { ChangePinForm } from '../../auth/ChangePinForm'
import { useCurrentUser } from '../../auth/useMe'
import { Avatar } from '../../components/Avatar'
import { ButtonRow, DetailRow, ListSection, RowIcon } from '../../components/List'
import { useToast } from '../../components/toast-context'
import { formatPhone } from '../../lib/units'
import { Screen } from '../../layout/Screen'
import { Sheet } from '../../layout/Sheet'

export const Route = createFileRoute('/_app/account')({ component: Account })

// Editing your name, number and photo arrives with Settings in week 3.
function Account() {
  const me = useCurrentUser()
  const toast = useToast()
  const [changingPin, setChangingPin] = useState(false)

  return (
    <Screen title="My account" back="/more">
      <div className="mb-6 flex flex-col items-center text-center">
        <Avatar name={me.name} url={me.avatar_url} size={88} />
        <p className="mt-3 text-[20px] font-bold text-plum">{me.name}</p>
        <p className="text-[14px] text-ink-muted">{me.is_superadmin ? 'Superadmin' : me.role_label}</p>
      </div>
      <ListSection title="Signing in">
        <DetailRow label="Phone number">{formatPhone(me.phone)}</DetailRow>
        <ButtonRow onClick={() => setChangingPin(true)} leading={<RowIcon><KeyRound className="size-5" /></RowIcon>} title="Change PIN" />
      </ListSection>

      {changingPin && (
        <Sheet title="Change PIN" onClose={() => setChangingPin(false)}>
          <ChangePinForm
            onDone={() => {
              setChangingPin(false)
              toast.success('PIN changed. Use the new one next time you sign in.')
            }}
          />
        </Sheet>
      )}
    </Screen>
  )
}
