import { createFileRoute } from '@tanstack/react-router'
import { Planned } from '../../screens/Planned'

export const Route = createFileRoute('/_app/day-book')({
  component: () => (
    <Planned title="Day book" week={1}>
      Today's sales, payments, expenses and the cash count.
    </Planned>
  ),
})
