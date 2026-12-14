import { createFileRoute } from '@tanstack/react-router'
import { Planned } from '../../screens/Planned'

export const Route = createFileRoute('/_app/customers')({
  component: () => (
    <Planned title="Customers" week={2}>
      Who owes the shop, and goods out on approval.
    </Planned>
  ),
})
