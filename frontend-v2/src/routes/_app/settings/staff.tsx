import { createFileRoute } from '@tanstack/react-router'
import { Planned } from '../../../screens/Planned'

export const Route = createFileRoute('/_app/settings/staff')({
  component: () => (
    <Planned title="Staff and roles" week={3} back="/more">
      Accounts, roles and what each role may do.
    </Planned>
  ),
})
