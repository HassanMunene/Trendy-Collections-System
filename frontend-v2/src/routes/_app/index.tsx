import { createFileRoute } from '@tanstack/react-router'
import { Planned } from '../../screens/Planned'

export const Route = createFileRoute('/_app/')({
  component: () => (
    <Planned title="Home" week={1}>
      Today's money and anything that needs attention.
    </Planned>
  ),
})
