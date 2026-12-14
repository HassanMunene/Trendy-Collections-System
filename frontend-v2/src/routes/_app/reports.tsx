import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { CalendarDays } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { MoneyMethod, Report, ReportChartPoint } from '../../api/types'
import { Chip, ChipRow } from '../../components/Choice'
import { ListSection } from '../../components/List'
import { Button, ErrorNotice, Field, IconButton, Input, Loading, Notice } from '../../components/ui'
import { isDate, todayInNairobi } from '../../day-book/dates'
import { Screen } from '../../layout/Screen'
import { Sheet } from '../../layout/Sheet'
import { cx } from '../../lib/cx'
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../../lib/payments'
import { formatDate, formatKes, formatMetres, formatPhone, plural, quantityLabel } from '../../lib/units'
import { presets } from '../../reports/ranges'

export const Route = createFileRoute('/_app/reports')({
  validateSearch: (s: Record<string, unknown>): { from?: string; to?: string } => ({
    from: isDate(s.from) ? s.from : undefined,
    to: isDate(s.to) ? s.to : undefined,
  }),
  component: Reports,
})

const METHODS = PAYMENT_METHODS.filter((m) => m.key !== 'account') as { key: MoneyMethod; label: string }[]
const expenseLabel = (key: string) => EXPENSE_CATEGORIES.find((c) => c.key === key)?.label ?? key

/** How the shop did over any dates: one column, most important first. */
function Reports() {
  const [today] = useState(todayInNairobi)
  const ranges = presets(today)
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const from = search.from ?? ranges[2].from
  const to = search.to ?? ranges[2].to
  const active = ranges.find((r) => r.from === from && r.to === to)?.key
  const [choosing, setChoosing] = useState(false)

  const report = useQuery({ queryKey: ['report', from, to], queryFn: () => api.report(from, to), placeholderData: keepPreviousData })
  const pick = (f: string, t: string) => void navigate({ search: { from: f, to: t }, replace: true })
  const data = report.data

  return (
    <Screen
      title="Reports"
      subtitle={from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`}
      actions={
        <IconButton label="Choose dates" onClick={() => setChoosing(true)}>
          <CalendarDays className="size-6" />
        </IconButton>
      }
      toolbar={
        <ChipRow>
          {ranges.map((r) => (
            <Chip key={r.key} active={active === r.key} onClick={() => pick(r.from, r.to)}>
              {r.label}
            </Chip>
          ))}
          <Chip active={!active} onClick={() => setChoosing(true)}>
            Other dates…
          </Chip>
        </ChipRow>
      }
    >
      {report.isLoading ? (
        <Loading label="Adding it up…" />
      ) : !data ? (
        <ErrorNotice problem={toProblem(report.error)} onRetry={() => report.refetch()} />
      ) : (
        <div className={cx('transition-opacity', report.isFetching && 'opacity-60')}>
          {report.error && <ErrorNotice problem={toProblem(report.error)} />}
          <Summary data={data} />
          <SalesChart points={data.chart.points} bucket={data.chart.bucket} />
          {data.profit && <Profit profit={data.profit} />}
          <BestSellers data={data} />
          <ByKind data={data} />
          <MoneyByMethod data={data} />
          <Expenses data={data} />
          <Orders data={data} />
          <Staff data={data} />
          <Debtors data={data} />
        </div>
      )}

      {choosing && <DatesSheet from={from} to={to} today={today} onClose={() => setChoosing(false)} onPick={(f, t) => { pick(f, t); setChoosing(false) }} />}
    </Screen>
  )
}

function DatesSheet({ from, to, today, onPick, onClose }: { from: string; to: string; today: string; onPick: (from: string, to: string) => void; onClose: () => void }) {
  const [f, setF] = useState(from)
  const [t, setT] = useState(to)
  const ok = isDate(f) && isDate(t)
  return (
    <Sheet
      onClose={onClose}
      title="Choose dates"
      footer={
        <Button block disabled={!ok} onClick={() => onPick(f <= t ? f : t, f <= t ? t : f)}>
          Show
        </Button>
      }
    >
      <div className="grid gap-4">
        <Field label="From">{(a) => <Input {...a} type="date" max={today} value={f} onChange={(e) => setF(e.target.value)} />}</Field>
        <Field label="To">{(a) => <Input {...a} type="date" max={today} value={t} onChange={(e) => setT(e.target.value)} />}</Field>
      </div>
    </Sheet>
  )
}

function Tile({ label, value, note, tone = 'default' }: { label: string; value: string; note?: ReactNode; tone?: 'default' | 'good' | 'bad' }) {
  return (
    <div className="rounded-3xl bg-white p-4">
      <span className="text-[13px] font-semibold text-ink-muted">{label}</span>
      <strong className={cx('tabular mt-1 block text-[22px] leading-tight font-bold break-words', tone === 'good' ? 'text-success' : tone === 'bad' ? 'text-danger' : 'text-plum')}>{value}</strong>
      {note && <span className="mt-1 block text-[12px] text-ink-muted">{note}</span>}
    </div>
  )
}

function Summary({ data }: { data: Report }) {
  const { sales, money } = data
  return (
    <div className="mb-5 grid grid-cols-2 gap-2.5">
      <Tile
        label="Sales"
        value={formatKes(sales.net_cents)}
        note={sales.returned_goods_cents > 0 ? `${plural(sales.count, 'sale')}, less ${formatKes(sales.returned_goods_cents)} returned` : `${plural(sales.count, 'sale')} · about ${formatKes(sales.average_cents)} each`}
      />
      <Tile label="Money in" value={formatKes(money.in_cents)} note="Cash, Send money, Paybill" />
      <Tile label="Money out" value={formatKes(money.out_cents)} note="Refunds and expenses" />
      <Tile label="Left after money out" value={formatKes(money.net_cents)} tone={money.net_cents < 0 ? 'bad' : 'good'} note={money.put_on_account_cents > 0 ? `${formatKes(money.put_on_account_cents)} more on "to pay"` : undefined} />
    </div>
  )
}

const shortDay = new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const shortMonth = new Intl.DateTimeFormat('en-KE', { month: 'short', year: '2-digit', timeZone: 'UTC' })

function SalesChart({ points, bucket }: { points: ReportChartPoint[]; bucket: 'day' | 'month' }) {
  const [picked, setPicked] = useState<ReportChartPoint | null>(null)
  if (points.length <= 1) return null
  const max = Math.max(1, ...points.map((p) => p.sales_cents))
  const best = points.reduce((a, b) => (b.sales_cents > a.sales_cents ? b : a), points[0])
  const label = (p: ReportChartPoint) => (bucket === 'month' ? shortMonth : shortDay).format(new Date(`${p.date}T00:00:00Z`))
  const total = points.reduce((n, p) => n + p.sales_cents, 0)
  const shown = picked ?? best

  return (
    <ListSection title={bucket === 'month' ? 'Sales by month' : 'Sales by day'}>
      <div className="p-4">
        {total === 0 ? (
          <p className="py-6 text-center text-[14px] text-ink-muted">No sales in these dates.</p>
        ) : (
          <>
            <p className="mb-3 text-[13px] text-ink-muted">
              {picked ? '' : 'Best: '}
              <strong className="text-plum">{label(shown)}</strong> · {formatKes(shown.sales_cents)} · {plural(shown.sales_count, 'sale')}
            </p>
            {/* Tap a bar to see that day: there's no hover on a phone. */}
            <div className="flex h-40 items-end gap-px" role="img" aria-label={`Sales per ${bucket}, highest ${formatKes(max)}`}>
              {points.map((p) => (
                <button key={p.date} type="button" onClick={() => setPicked(p)} className="flex h-full min-w-0 flex-1 flex-col justify-end" aria-label={`${label(p)}: ${formatKes(p.sales_cents)}`}>
                  <span
                    className={cx('block rounded-t-sm', p.sales_cents === 0 ? 'bg-blush-200' : shown.date === p.date ? 'bg-plum' : 'bg-rose/80')}
                    style={{ height: `${Math.max(p.sales_cents > 0 ? 3 : 1, (p.sales_cents / max) * 100)}%` }}
                  />
                </button>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-ink-muted">
              <span>{label(points[0])}</span>
              {points.length > 2 && <span>{label(points[Math.floor(points.length / 2)])}</span>}
              <span>{label(points[points.length - 1])}</span>
            </div>
          </>
        )}
      </div>
    </ListSection>
  )
}

function ShareBar({ share }: { share: number }) {
  return (
    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-blush-200">
      <div className="h-full rounded-full bg-rose" style={{ width: `${Math.max(2, Math.round(share * 100))}%` }} />
    </div>
  )
}

const Empty = ({ children }: { children: ReactNode }) => <p className="px-4 py-5 text-center text-[14px] text-ink-muted">{children}</p>

function BarRow({ title, value, note, share }: { title: ReactNode; value: ReactNode; note?: ReactNode; share: number }) {
  return (
    <div className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-3 text-[15px]">
        <span className="min-w-0 truncate font-semibold text-plum">{title}</span>
        <span className="tabular shrink-0">{value}</span>
      </div>
      {note && <div className="text-[12px] text-ink-muted">{note}</div>}
      <ShareBar share={share} />
    </div>
  )
}

function BestSellers({ data }: { data: Report }) {
  const top = data.top_products[0]?.total_cents || 1
  return (
    <>
      <ListSection title="Best sellers">
        {data.top_products.length === 0 && <Empty>No products sold in these dates.</Empty>}
        {data.top_products.map((p) => (
          <BarRow key={p.stock_item_id} title={p.name} value={formatKes(p.total_cents)} note={`${quantityLabel(p.quantity, p.unit)} sold`} share={p.total_cents / top} />
        ))}
      </ListSection>
      {data.top_fabrics.length > 0 && (
        <ListSection title="Fabric by the metre">
          {data.top_fabrics.map((f) => (
            <div key={f.fabric_id} className="flex items-baseline justify-between gap-3 px-4 py-3">
              <span className="min-w-0 truncate text-[15px] font-semibold text-plum">
                <span className="font-mono text-[12px] text-rose-dark">{f.code}</span> {f.name}
              </span>
              <span className="tabular shrink-0 text-right">
                {formatKes(f.total_cents)}
                <span className="block text-[12px] text-ink-muted">{formatMetres(f.length_cm)}</span>
              </span>
            </div>
          ))}
        </ListSection>
      )}
    </>
  )
}

function ByKind({ data }: { data: Report }) {
  const total = data.categories.reduce((n, c) => n + c.total_cents, 0) || 1
  return (
    <ListSection title="Sales by kind">
      {data.categories.length === 0 && <Empty>Nothing sold in these dates.</Empty>}
      {data.categories.map((c) => (
        <BarRow
          key={c.name}
          title={c.name}
          value={
            <>
              {formatKes(c.total_cents)} <span className="text-[12px] text-ink-muted">· {Math.round((c.total_cents / total) * 100)}%</span>
            </>
          }
          note={c.length_cm != null ? formatMetres(c.length_cm) : `${c.quantity ?? 0} sold`}
          share={c.total_cents / total}
        />
      ))}
    </ListSection>
  )
}

function Row({ label, value, strong, tone }: { label: ReactNode; value: ReactNode; strong?: boolean; tone?: 'good' | 'bad' }) {
  return (
    <div className={cx('flex items-baseline justify-between gap-3 px-4 py-3 text-[15px]', strong && 'font-bold text-plum')}>
      <span className={cx(!strong && 'text-ink-muted')}>{label}</span>
      <span className={cx('tabular text-right', tone === 'good' && 'text-success', tone === 'bad' && 'text-danger')}>{value}</span>
    </div>
  )
}

const signed = (cents: number) => (cents < 0 ? `− ${formatKes(-cents)}` : formatKes(cents))

function Profit({ profit }: { profit: NonNullable<Report['profit']> }) {
  return (
    <>
      <ListSection title="Rough profit">
        <Row label="Sales and collected orders" value={formatKes(profit.revenue_cents)} />
        <Row label="What the goods cost" value={signed(-profit.cost_cents)} />
        <Row label="Gross profit" value={signed(profit.gross_cents)} strong />
        <Row label="Expenses" value={signed(-profit.expenses_cents)} />
        <Row label="Profit after expenses" value={signed(profit.after_expenses_cents)} strong tone={profit.after_expenses_cents < 0 ? 'bad' : 'good'} />
      </ListSection>
      <p className="-mt-3 mb-5 px-1 text-[12px] text-ink-muted">Uses each product's cost price today and each roll's cost per metre. Custom orders count when collected.</p>
      {profit.lines_without_cost > 0 && (
        <Notice tone="warn" className="mb-5">
          {plural(profit.lines_without_cost, 'item')} sold here {profit.lines_without_cost === 1 ? 'has' : 'have'} no cost price, so profit looks higher than it is. Add costs under Stock.
        </Notice>
      )}
    </>
  )
}

function MoneyByMethod({ data }: { data: Report }) {
  const m = data.money
  const inFor = (k: MoneyMethod) => m.sales_in[k] + m.order_payments_in[k] + m.account_payments_in[k]
  const outFor = (k: MoneyMethod) => m.refunds_out[k] + m.expenses_out[k]
  return (
    <>
      <ListSection title="Money by method">
        {METHODS.map((method) => (
          <div key={method.key} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-plum">{method.label}</span>
              <span className="tabular block text-[12px] text-ink-muted">
                In {formatKes(inFor(method.key))} · out {formatKes(outFor(method.key))}
              </span>
            </span>
            <span className={cx('tabular shrink-0 text-[15px] font-bold', m.net_by_method[method.key] < 0 ? 'text-danger' : 'text-plum')}>{formatKes(m.net_by_method[method.key])}</span>
          </div>
        ))}
      </ListSection>
      <p className="-mt-3 mb-5 px-1 text-[12px] text-ink-muted">
        In counts sales, order payments and debts paid off. “To pay” sales aren't money yet: {formatKes(m.put_on_account_cents)} was given on credit in these dates.
      </p>
    </>
  )
}

function Expenses({ data }: { data: Report }) {
  const total = data.expenses.total_cents || 1
  return (
    <ListSection title={`Expenses · ${formatKes(data.expenses.total_cents)}`}>
      {data.expenses.by_category.length === 0 && <Empty>No expenses recorded in these dates.</Empty>}
      {data.expenses.by_category.map((e) => (
        <BarRow key={e.category} title={expenseLabel(e.category)} value={formatKes(e.total_cents)} note={plural(e.count, 'payment')} share={e.total_cents / total} />
      ))}
    </ListSection>
  )
}

function SeeAll({ to, children }: { to: '/workroom' | '/customers'; children: ReactNode }) {
  return (
    <Link to={to} search={to === '/customers' ? { show: 'owing' } : {}} className="text-[14px] font-semibold text-rose-dark">
      {children}
    </Link>
  )
}

function Orders({ data }: { data: Report }) {
  const o = data.orders
  return (
    <ListSection title="Custom orders" action={<SeeAll to="/workroom">Workroom</SeeAll>}>
      <Row label="Taken" value={`${plural(o.taken_count, 'order')} · ${formatKes(o.taken_cents)}`} />
      <Row label="Collected" value={`${plural(o.collected_count, 'order')} · ${formatKes(o.collected_cents)}`} />
      <Row label="Cancelled" value={plural(o.cancelled_count, 'order')} />
      {o.open_count > 0 && <Row label="Open now" value={`${plural(o.open_count, 'order')} · ${formatKes(o.open_balance_cents)} to pay`} />}
    </ListSection>
  )
}

function Staff({ data }: { data: Report }) {
  return (
    <ListSection title="Sales by staff">
      {data.staff.length === 0 && <Empty>No sales in these dates.</Empty>}
      {data.staff.map((s) => (
        <Row key={s.id} label={<span className="font-semibold text-plum">{s.name}</span>} value={<>{formatKes(s.total_cents)} <span className="text-[12px] text-ink-muted">· {plural(s.count, 'sale')}</span></>} />
      ))}
    </ListSection>
  )
}

function Debtors({ data }: { data: Report }) {
  const d = data.debtors
  return (
    <ListSection title={d.count ? `Who owes the shop · ${formatKes(d.total_cents)}` : 'Who owes the shop'} action={<SeeAll to="/customers">Customers</SeeAll>}>
      {d.count === 0 && <Empty>Nobody owes anything.</Empty>}
      {d.customers.map((c) => (
        <Link key={c.id} to="/customers/$customerId" params={{ customerId: String(c.id) }} search={{}} className="flex items-baseline justify-between gap-3 px-4 py-3 active:bg-blush-100">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-plum">{c.name}</span>
            <span className="block truncate text-[12px] text-ink-muted">{[c.stall, formatPhone(c.phone)].filter(Boolean).join(' · ')}</span>
          </span>
          <span className="tabular shrink-0 text-[15px] font-bold text-warn">{formatKes(c.owed_cents)}</span>
        </Link>
      ))}
      {d.count > d.customers.length && <p className="px-4 py-2 text-[12px] text-ink-muted">Showing the {d.customers.length} who owe the most.</p>}
    </ListSection>
  )
}
