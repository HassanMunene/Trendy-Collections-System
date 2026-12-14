import { createFileRoute } from '@tanstack/react-router'
import { Planned } from '../../screens/Planned'

export const Route = createFileRoute('/_app/sell')({
  component: () => (
    <Planned title="Sell" week={1}>
      The counter: basket, agreed prices, payment and receipt.
    </Planned>
  ),
})
