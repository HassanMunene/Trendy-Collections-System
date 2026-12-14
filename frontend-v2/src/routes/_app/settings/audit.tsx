import { createFileRoute } from '@tanstack/react-router'
import { Planned } from '../../../screens/Planned'

export const Route = createFileRoute('/_app/settings/audit')({
  component: () => (
    <Planned title="Audit log" week={3} back="/more">
      Every change and sign-in, newest first.
    </Planned>
  ),
})
