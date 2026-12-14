import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { Roll } from '../api/types'
import { Sheet } from '../layout/Sheet'
import { useDebounced } from '../lib/useDebounced'
import { formatKes, formatMetres } from '../lib/units'
import { Swatch } from './Choice'
import { ButtonRow, ListSection } from './List'
import { SearchInput } from './SearchInput'
import { ErrorNotice, Loading } from './ui'

/** Pick the roll that fabric is cut from: fabric by the metre, or fabric used in sewing. */
export function RollPicker({ title = 'Fabric by the metre', onPick, onClose }: { title?: string; onPick: (roll: Roll) => void; onClose: () => void }) {
  const [search, setSearch] = useState('')
  const q = useDebounced(search.trim())
  const rolls = useQuery({
    queryKey: ['rolls', 'picker', q],
    queryFn: () => api.rolls({ q: q || undefined, status: 'active' }),
    placeholderData: keepPreviousData,
  })

  return (
    <Sheet onClose={onClose} title={title} description="Pick the roll the fabric is cut from.">
      <div className="sticky top-0 z-10 -mx-5 bg-blush-100 px-5 pb-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Colour, fabric or roll tag" aria-label="Search rolls" />
      </div>
      {rolls.error && <ErrorNotice problem={toProblem(rolls.error)} onRetry={() => rolls.refetch()} />}
      {rolls.isLoading && <Loading />}
      {rolls.data?.data.length === 0 && <p className="py-6 text-center text-[14px] text-ink-muted">No roll in stock matches.</p>}
      {!!rolls.data?.data.length && (
        <ListSection>
          {rolls.data.data.map((roll) => (
            <ButtonRow
              key={roll.id}
              onClick={() => onPick(roll)}
              leading={<Swatch name={roll.fabric?.colour?.name} />}
              title={roll.fabric?.display_name ?? roll.tag}
              subtitle={`Roll ${roll.tag}${roll.fabric?.retail_price_cents_per_m ? ` · ${formatKes(roll.fabric.retail_price_cents_per_m)}/m` : ''}`}
              trailing={<span className="tabular text-[15px] font-semibold text-plum">{formatMetres(roll.balance_cm)}</span>}
              chevron={false}
            />
          ))}
        </ListSection>
      )}
    </Sheet>
  )
}
