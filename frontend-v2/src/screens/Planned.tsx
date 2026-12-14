import { Hammer } from 'lucide-react'
import { EmptyState } from '../components/ui'
import { Screen } from '../layout/Screen'

/** Stand-in for a screen that is still being rebuilt; says when it arrives. */
export function Planned({ title, week, back, children }: { title: string; week: number; back?: string; children: string }) {
  return (
    <Screen title={title} back={back}>
      <EmptyState icon={<Hammer className="size-7" />} title={`Coming in week ${week}`}>
        {children}
      </EmptyState>
    </Screen>
  )
}
