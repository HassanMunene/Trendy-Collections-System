import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { toProblem } from '../api/client'
import { api } from '../api/endpoints'
import { useCan } from '../auth/useMe'
import { PlusGlyphIcon, SearchIcon } from '../components/icons'
import { RollCard } from '../components/RollCard'
import { Button, ErrorNotice, Input, Loading, PageHeader, Select } from '../components/ui'
import { cx } from '../lib/cx'
import { plural } from '../lib/units'
import { useLookups } from '../lib/useLookups'

// Phone surfaces: a white panel with one hairline border, the app's card language.
const card = 'rounded-xl border border-line-soft bg-white'

export function RollsPage() {
  const canReceive = useCan('receive_stock')
  const [params, setParams] = useSearchParams()
  const lookups = useLookups()
  const [search, setSearch] = useState(params.get('q') ?? '')

  const q = params.get('q') ?? ''
  const categoryId = params.get('category_id') ?? ''
  const fabricId = params.get('fabric_id') ?? ''
  const low = params.get('low') === '1'
  const status = params.get('status') ?? 'active'
  const sort = params.get('sort') ?? 'newest'
  const page = Number(params.get('page') ?? '1')

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === '') next.delete(k)
      else next.set(k, v)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next, { replace: true })
  }

  // Search as you type, but wait until typing pauses.
  useEffect(() => {
    if (search === q) return
    const t = setTimeout(() => update({ q: search.trim() || null }), 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const query = useQuery({
    queryKey: ['rolls', { q, categoryId, fabricId, low, status, sort, page }],
    queryFn: () =>
      api.rolls({ q: q || undefined, category_id: categoryId || undefined, fabric_id: fabricId || undefined, low: low ? 1 : undefined, status, sort, page }),
    placeholderData: keepPreviousData,
  })

  const filtersActive = Boolean(q || categoryId || fabricId || low || status !== 'active')

  const openReceive = () => {
    const next = new URLSearchParams(params)
    next.set('receive', '1')
    setParams(next)
  }

  return (
    <>
      {/* Phones name the page in the bar, so only laptops get the page header. */}
      <div className="hidden md:block">
        <PageHeader
          title="Rolls & stock"
          subtitle={query.data ? `${plural(query.data.meta.total, 'roll')}${status === 'active' ? ' in stock' : ''}` : ' '}
          action={canReceive && <Button onClick={openReceive}>+ Receive stock</Button>}
        />
      </div>

      {query.data && (
        <div className="flex min-h-11 items-center justify-between gap-3 pt-4 md:hidden">
          <p className="text-[13px] text-ink-muted">
            {plural(query.data.meta.total, 'roll')}
            {status === 'active' ? ' in stock' : ''}
          </p>
          {canReceive && (
            <button
              type="button"
              onClick={openReceive}
              className="-mr-1.5 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1.5 text-[14px] font-semibold text-rose-dark transition select-none active:bg-blush-100"
            >
              <PlusGlyphIcon size={16} />
              Receive stock
            </button>
          )}
        </div>
      )}

      {fabricId && (
        <div className={cx(card, 'mt-3 mb-3 flex items-center justify-between gap-2 px-4 py-2.5 md:mt-0')}>
          <span className="text-[13px] text-ink md:text-sm">Showing rolls of one fabric only.</span>
          <Button variant="ghost" className="-my-1 min-h-11 flex-none px-2 text-[13px] md:min-h-8 md:text-sm" onClick={() => update({ fabric_id: null })}>
            Show all
          </Button>
        </div>
      )}
      <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 -mx-4 mb-4 border-b border-line-soft bg-white/95 px-4 pt-1 pb-2 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:border sm:p-3 md:top-0 md:bg-white md:backdrop-blur-none">
        <label className="relative block">
          <span className="sr-only">Search rolls</span>
          <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-ink-muted md:left-3">
            <SearchIcon className="size-5 md:size-4" />
          </span>
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tag, colour, material, supplier…"
            className="min-h-14 rounded-xl pl-12 text-[15px] md:min-h-11 md:rounded-lg md:pl-10 md:text-base"
            autoComplete="off"
          />
        </label>
        <div className="mt-2.5 flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filter by category">
          <Chip active={!categoryId} onClick={() => update({ category_id: null })}>
            All
          </Chip>
          {lookups.data?.categories.map((c) => (
            <Chip key={c.id} active={categoryId === String(c.id)} onClick={() => update({ category_id: String(c.id) })}>
              {c.name}
            </Chip>
          ))}
          <Chip active={low} onClick={() => update({ low: low ? null : '1' })} tone="warn">
            Running low
          </Chip>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Select aria-label="Show" value={status} onChange={(e) => update({ status: e.target.value === 'active' ? null : e.target.value })} className="text-[14px] md:min-h-10 md:py-1.5 md:text-sm">
            <option value="active">In stock</option>
            <option value="finished">Finished</option>
            <option value="all">All rolls</option>
          </Select>
          <Select aria-label="Sort" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? null : e.target.value })} className="text-[14px] md:min-h-10 md:py-1.5 md:text-sm">
            <option value="newest">Newest first</option>
            <option value="balance_asc">Least left first</option>
            <option value="balance_desc">Most left first</option>
            <option value="tag">By tag</option>
          </Select>
        </div>
      </div>

      {query.isLoading && <Loading />}
      {query.error && <ErrorNotice problem={toProblem(query.error)} onRetry={() => query.refetch()} />}

      {query.data && query.data.data.length === 0 && (
        <div className={cx(card, 'px-4 py-8 text-center')}>
          <p className="text-[15px] font-semibold text-plum">{filtersActive ? 'No rolls match' : 'No rolls yet'}</p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-ink-muted">
            {filtersActive ? 'Try a different search or filter.' : 'Rolls appear here once they are received.'}
          </p>
          {(filtersActive || canReceive) && (
            <div className="mt-4 flex justify-center">
              {filtersActive ? (
                <Button variant="secondary" onClick={() => { setSearch(''); setParams({}, { replace: true }) }}>
                  Clear filters
                </Button>
              ) : (
                <Button onClick={openReceive}>Receive stock</Button>
              )}
            </div>
          )}
        </div>
      )}

      {query.data && query.data.data.length > 0 && (
        <>
          <div className={cx('grid gap-2 sm:grid-cols-2 md:gap-2.5 xl:grid-cols-3', query.isFetching && 'opacity-70')}>
            {query.data.data.map((roll) => (
              <RollCard key={roll.id} roll={roll} />
            ))}
          </div>
          {query.data.meta.last_page > 1 && (
            <nav className="mt-5 flex items-center justify-between gap-3" aria-label="Pages">
              <Button variant="secondary" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
                ← Previous
              </Button>
              <span className="text-[13px] text-ink-muted md:text-sm">
                Page {page} of {query.data.meta.last_page}
              </span>
              <Button variant="secondary" disabled={page >= query.data.meta.last_page} onClick={() => update({ page: String(page + 1) })}>
                Next →
              </Button>
            </nav>
          )}
        </>
      )}
    </>
  )
}

function Chip({ active, onClick, children, tone = 'default' }: { active: boolean; onClick: () => void; children: React.ReactNode; tone?: 'default' | 'warn' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'min-h-11 flex-none rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition select-none active:scale-[0.98] md:min-h-9 md:px-3.5 md:active:scale-100',
        active
          ? tone === 'warn'
            ? 'border-amber-600 bg-amber-100 text-amber-900'
            : 'border-rose bg-rose text-white'
          : 'border-line bg-white text-plum md:text-ink-muted md:hover:border-plum-300',
      )}
    >
      {children}
    </button>
  )
}
