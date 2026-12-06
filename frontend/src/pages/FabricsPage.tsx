import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { Fabric } from '../api/types'
import { useCan } from '../auth/useMe'
import { DataTable, type DataTableColumn } from '../components/DataTable'
import { PlusGlyphIcon, SearchIcon, XMarkIcon } from '../components/icons'
import { FabricDrawer } from '../components/FabricDrawer'
import { Button, ErrorNotice, Input, Loading, PageHeader, Pill, Swatch } from '../components/ui'
import { cx } from '../lib/cx'
import { formatKes, formatMetres, plural } from '../lib/units'
import { CategoryChip } from './ProductsPage'

const PAGE_SIZE = 10

// Phone surfaces: a white panel with one hairline border, the app's card language.
const card = 'rounded-xl border border-line-soft bg-white'

export function FabricsPage() {
    const canManage = useCan('manage_catalogue')
    const navigate = useNavigate()
    const [searchParams, setSearchParams] = useSearchParams()
    const newOpen = canManage && searchParams.get('new') === '1'
    const editId = Number(searchParams.get('edit')) || null
    const [q, setQ] = useState('')
    const [showInactive, setShowInactive] = useState(false)
    const [page, setPage] = useState(1)
    const [itemsPerPage, setItemsPerPage] = useState(PAGE_SIZE)
    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['fabrics', { showInactive }],
        queryFn: () => api.fabrics({ include_inactive: showInactive }),
    })

    function openNew() {
    const next = new URLSearchParams(searchParams)
    next.delete('edit')
    next.set('new', '1')
    setSearchParams(next)
  }

  function openEdit(id: number) {
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    next.set('edit', String(id))
    setSearchParams(next)
  }

  function closeDrawer() {
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    next.delete('edit')
    setSearchParams(next, { replace: true })
  }

  const editingFabric = editId ? data?.find((f) => f.id === editId) : undefined

  const term = q.trim().toLowerCase()
  const shown = (data ?? []).filter((f) => !term || `${f.code} ${f.display_name} ${f.category?.name} ${f.shade_code}`.toLowerCase().includes(term))
    const pageCount = Math.max(1, Math.ceil(shown.length / itemsPerPage))
    const safePage = Math.min(page, pageCount)
    const pageRows = shown.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage)

    const columns: DataTableColumn<Fabric>[] = [
        {
            key: 'code',
            header: 'Code',
            noWrap: true,
            mobile: 'detail',
            render: (f) => (
                <Link to={`/fabrics/${f.id}`} className="font-mono text-sm font-bold text-rose-dark hover:underline">
                    {f.code}
                </Link>
            ),
        },
        {
            key: 'fabric',
            header: 'Fabric',
            mobile: 'title',
            render: (f) => (
                <span className="flex items-center gap-2 font-semibold text-plum">
                    <Swatch name={f.colour?.name} />
                    <span className="truncate">{f.display_name}</span>
                </span>
            ),
        },
        {
            key: 'category',
            header: 'Category',
            headerClassName: 'hidden md:table-cell',
            cellClassName: 'hidden md:table-cell',
            render: (f) => f.category?.name || '—',
        },
        {
            key: 'width',
            header: 'Width',
            align: 'right',
            noWrap: true,
            headerClassName: 'hidden lg:table-cell',
            cellClassName: 'hidden lg:table-cell',
            render: (f) => (f.width_cm ? `${f.width_cm} cm` : '—'),
        },
        {
            key: 'price',
            header: 'Price/m',
            align: 'right',
            noWrap: true,
            headerClassName: 'hidden sm:table-cell',
            cellClassName: 'hidden sm:table-cell',
            render: (f) => (f.retail_price_cents_per_m != null ? formatKes(f.retail_price_cents_per_m) : '—'),
        },
        {
            key: 'balance',
            header: 'In stock',
            align: 'right',
            noWrap: true,
            render: (f) => <span className="font-semibold text-plum">{formatMetres(f.balance_cm ?? 0)}</span>,
        },
        {
            key: 'rolls',
            header: 'Rolls',
            align: 'right',
            noWrap: true,
            headerClassName: 'hidden sm:table-cell',
            cellClassName: 'hidden sm:table-cell',
            render: (f) => plural(f.rolls_in_stock ?? 0, 'roll'),
        },
        {
            key: 'status',
            header: 'Status',
            noWrap: true,
            render: (f) => <Pill tone={f.active ? 'success' : 'muted'}>{f.active ? 'In catalogue' : 'Not sold'}</Pill>,
        },
        ...(canManage
            ? [
                  {
                      key: 'actions',
                      header: 'Actions',
                      align: 'right' as const,
                      noWrap: true,
                      render: (f: Fabric) => (
                          <Button variant="secondary" className="min-h-9 px-3 text-sm" onClick={() => openEdit(f.id)}>
                              Edit
                          </Button>
                      ),
                  },
              ]
            : []),
    ]

  return (
    <>
      {/* Phones name the page in the bar, so only laptops get the page header. */}
      <div className="hidden md:block">
        <PageHeader
          title="Fabrics"
          subtitle="Each fabric design the shop stocks, and how much of it is left across all rolls."
          action={canManage && <Button onClick={openNew}>+ New fabric</Button>}
        />
      </div>

      {error && <ErrorNotice problem={toProblem(error)} onRetry={() => refetch()} />}

      {!error && (
        <div className="hidden md:block">
          <DataTable
                    columns={columns}
                    data={pageRows}
                    isLoading={isLoading}
                    rowKey="id"
                    currentPage={safePage}
                    itemsPerPage={itemsPerPage}
                    totalItems={shown.length}
                    onPageChange={setPage}
                    onItemsPerPageChange={(size) => {
                        setItemsPerPage(size)
                        setPage(1)
                    }}
                    onRowClick={(f) => navigate(`/fabrics/${f.id}`)}
                    rowClassName={(f) => (f.active ? '' : 'text-ink-muted')}
                    searchValue={q}
                    onSearchChange={(value) => {
                        setQ(value)
                        setPage(1)
                    }}
                    searchPlaceholder="Search code, name, category…"
                    toolbar={
                        <label className="flex min-h-11 items-center gap-2 text-sm text-ink-muted">
                            <input
                                type="checkbox"
                                className="size-5 accent-rose"
                                checked={showInactive}
                                onChange={(event) => {
                                    setShowInactive(event.target.checked)
                                    setPage(1)
                                }}
                            />
                            Show fabrics no longer sold
                        </label>
                    }
            emptyContent={
              <div className="flex flex-col items-center gap-2 text-center">
                <p className="font-display text-xl text-plum">{data?.length ? 'No fabric matches' : 'No fabrics yet'}</p>
                <p className="max-w-md text-sm text-ink-muted">
                  {data?.length ? 'Try another search.' : 'Fabrics are added when you receive the first roll, or with "New fabric".'}
                </p>
                {!data?.length && canManage && (
                  <Button onClick={openNew} className="mt-2">
                    + New fabric
                  </Button>
                )}
              </div>
            }
          />
        </div>
      )}

      <div className="pt-4 md:hidden">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            placeholder="Code, name or category"
            value={q}
            onChange={(event) => {
              setQ(event.target.value)
              setPage(1)
            }}
            aria-label="Search fabrics"
            className="min-h-14 rounded-xl pr-12 pl-12 text-[15px] [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ('')
                setPage(1)
              }}
              aria-label="Clear search"
              className="absolute inset-y-0 right-1 grid w-11 place-items-center rounded-lg text-ink-muted transition select-none active:bg-blush-100"
            >
              <XMarkIcon className="size-4" />
            </button>
          )}
        </div>

        <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <CategoryChip
            active={!showInactive}
            onClick={() => {
              setShowInactive(false)
              setPage(1)
            }}
            className="min-h-11"
          >
            Selling now
          </CategoryChip>
          <CategoryChip
            active={showInactive}
            onClick={() => {
              setShowInactive(true)
              setPage(1)
            }}
            className="min-h-11"
          >
            All
          </CategoryChip>
        </div>
      </div>

      <div className="mt-3 mb-2 flex min-h-11 items-center justify-between gap-3 md:hidden">
        <p className="text-[13px] text-ink-muted">
          {data ? `${shown.length} ${shown.length === 1 ? 'fabric' : 'fabrics'}` : ' '}
        </p>
        {canManage && (
          <button
            type="button"
            onClick={openNew}
            className="-mr-1.5 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1.5 text-[14px] font-semibold text-rose-dark transition select-none active:bg-blush-100"
          >
            <PlusGlyphIcon size={16} />
            New fabric
          </button>
        )}
      </div>

      {isLoading && (
        <div className="md:hidden">
          <Loading />
        </div>
      )}

      {!isLoading && data && shown.length === 0 && (
        <div className={cx(card, 'px-4 py-8 text-center md:hidden')}>
          <p className="text-[15px] font-semibold text-plum">{data.length ? 'No fabric matches' : 'No fabrics yet'}</p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-ink-muted">
            {data.length ? 'Try another search or show fabrics no longer sold.' : 'Fabrics are added when you receive the first roll, or with "New fabric".'}
          </p>
        </div>
      )}

      {!isLoading && shown.length > 0 && (
        <ul className="grid gap-2 md:hidden">
          {shown.map((f) => (
            <li key={f.id}>
              <Link
                to={`/fabrics/${f.id}`}
                className="flex min-h-16 items-center gap-3 rounded-xl border border-line-soft bg-white p-3.5 transition select-none active:bg-blush-50"
              >
                <Swatch name={f.colour?.name} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className={cx('block truncate text-[15px] font-semibold', f.active ? 'text-plum' : 'text-ink-muted')}>
                    {f.display_name}
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] text-ink-muted">
                    <span className="font-mono">{f.code}</span>
                    {f.category?.name ? ` · ${f.category.name}` : ''}
                    {f.width_cm ? ` · ${f.width_cm} cm` : ''}
                  </span>
                </span>
                <span className="flex flex-none flex-col items-end gap-1 text-right">
                  <span className="tabular text-[13px] font-semibold text-plum">{formatMetres(f.balance_cm ?? 0)}</span>
                  <span className="text-[12px] text-ink-muted">
                    {f.retail_price_cents_per_m != null ? `${formatKes(f.retail_price_cents_per_m)}/m` : 'No price'}
                  </span>
                  {!f.active && <Pill tone="muted">Not sold</Pill>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {newOpen && <FabricDrawer onClose={closeDrawer} />}
      {!newOpen && canManage && editingFabric && <FabricDrawer key={editingFabric.id} fabric={editingFabric} onClose={closeDrawer} />}
    </>
  )
}
