import { createFileRoute } from '@tanstack/react-router'
import { Planned } from '../../screens/Planned'

export const Route = createFileRoute('/_app/stock')({
  component: () => (
    <Planned title="Stock" week={2}>
      Products, fabric with its rolls, and supplies. Receive new stock.
    </Planned>
  ),
})
