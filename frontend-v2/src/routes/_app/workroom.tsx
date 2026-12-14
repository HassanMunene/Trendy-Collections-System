import { createFileRoute } from '@tanstack/react-router'
import { Planned } from '../../screens/Planned'

export const Route = createFileRoute('/_app/workroom')({
  component: () => (
    <Planned title="Workroom" week={3}>
      Sewing for the shelf and custom orders.
    </Planned>
  ),
})
