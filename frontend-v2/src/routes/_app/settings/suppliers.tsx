import { createFileRoute } from '@tanstack/react-router'
import { Planned } from '../../../screens/Planned'

export const Route = createFileRoute('/_app/settings/suppliers')({
  component: () => (
    <Planned title="Suppliers" week={3} back="/more">
      The shops and people you buy from.
    </Planned>
  ),
})
