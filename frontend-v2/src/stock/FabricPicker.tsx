import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { Fabric } from '../api/types'
import { Swatch } from '../components/Choice'
import { ButtonRow, ListSection } from '../components/List'
import { SearchInput } from '../components/SearchInput'
import { ErrorNotice, Loading } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { formatMetres } from '../lib/units'

/** Choose one of the fabrics the shop stocks. */
export function FabricPicker({ onPick, onClose }: { onPick: (f: Fabric) => void; onClose: () => void }) {
  const [search, setSearch] = useState('')
  const fabrics = useQuery({ queryKey: ['fabrics', { includeInactive: false }], queryFn: () => api.fabrics() })
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = (fabrics.data ?? []).filter((f) => words.every((w) => `${f.code} ${f.display_name} ${f.category?.name ?? ''}`.toLowerCase().includes(w)))

  return (
    <Sheet onClose={onClose} title="Which fabric?">
      <div className="sticky top-0 z-10 -mx-5 bg-blush-100 px-5 pb-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Code, colour, material" aria-label="Search fabrics" />
      </div>
      {fabrics.error && <ErrorNotice problem={toProblem(fabrics.error)} onRetry={() => fabrics.refetch()} />}
      {fabrics.isLoading && <Loading />}
      {fabrics.data && shown.length === 0 && <p className="py-6 text-center text-[14px] text-ink-muted">No fabric matches.</p>}
      {shown.length > 0 && (
        <ListSection>
          {shown.map((f) => (
            <ButtonRow
              key={f.id}
              onClick={() => onPick(f)}
              leading={<Swatch name={f.colour?.name} />}
              title={f.display_name}
              subtitle={[f.code, f.category?.name].filter(Boolean).join(' · ')}
              trailing={<span className="tabular text-[14px] font-semibold text-plum">{formatMetres(f.balance_cm ?? 0)}</span>}
              chevron={false}
            />
          ))}
        </ListSection>
      )}
    </Sheet>
  )
}
