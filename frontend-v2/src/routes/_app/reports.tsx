import { createFileRoute } from '@tanstack/react-router'
import { Planned } from '../../screens/Planned'

export const Route = createFileRoute('/_app/reports')({
  component: () => (
    <Planned title="Reports" week={3}>
      Sales, best sellers and money over any dates.
    </Planned>
  ),
})
