import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Banknote, ChevronLeft, ChevronRight, Receipt } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { AccountPayment, DayBook as DayBookData, Expense, PaymentMethod } from '../../api/types'
import { useCan } from '../../auth/useMe'
import { ButtonRow, InfoRow, LinkRow, ListSection } from '../../components/List'
import { useToast } from '../../components/toast-context'
import { Button, ErrorNotice, Loading, Pill } from '../../components/ui'
import { VoidSheet } from '../../components/VoidSheet'
import { CashCountSheet } from '../../day-book/CashCountSheet'
import { dayLabel, isDate, shiftDate, timeOfDay, todayInNairobi } from '../../day-book/dates'
import { ExpenseSheet } from '../../day-book/ExpenseSheet'
import { dayBookQuery, paymentMethodsOf, saleName } from '../../day-book/queries'
import { Screen } from '../../layout/Screen'
import { SplitView } from '../../layout/SplitView'
import { cx } from '../../lib/cx'
import { PAYMENT_METHODS } from '../../lib/payments'
import { formatDate, formatKes, plural } from '../../lib/units'

interface DayBookSearch {
  /** The day shown; left out for today. */
  date?: string
  /** Opened from Home's "Count cash". */
  count?: boolean
}

export const Route = createFileRoute('/_app/day-book')({
  validateSearch: (search: Record<string, unknown>): DayBookSearch => ({
    date: isDate(search.date) ? search.date : undefined,
    count: search.count === true || search.count === 'true' ? true : undefined,
  }),
  component: () => <SplitView list={<DayBook />} placeholder={<Placeholder />} />,
})


/** One shop day, like a page of the sales book, with the totals the book never had. */
function DayBook() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const today = todayInNairobi()
  const date = search.date ?? today
  const isToday = date === today
  const canExpense = useCan('record_expenses')
  const canCount = useCan('close_day')
  const canVoid = useCan('void_sales')
  const qc = useQueryClient()
  const toast = useToast()
  const [adding, setAdding] = useState(false)
  const [voiding, setVoiding] = useState<{ kind: 'payment'; item: AccountPayment } | { kind: 'expense'; item: Expense } | null>(null)

  const book = useQuery(dayBookQuery(date))
  const data = book.data
  const go = (d: string) => navigate({ to: '/day-book', search: { date: d === today ? undefined : d }, replace: true })
  const closeCount = () => navigate({ search: (prev) => ({ ...prev, count: undefined }), replace: true })

  return (
    <Screen
      title="Day book"
      subtitle={data ? `${data.weekday}, ${formatDate(data.date)}` : formatDate(date)}
      toolbar={<DaySwitcher date={date} today={today} onGo={go} />}
    >
      {book.error && <ErrorNotice problem={toProblem(book.error)} onRetry={() => book.refetch()} />}
      {book.isLoading && <Loading />}

      {data && (
        <>
          <Totals book={data} />

          {isToday && (canExpense || canCount) && (
            <div className="mb-5 grid grid-cols-2 gap-2">
              {canExpense && (
                <Button variant="secondary" onClick={() => setAdding(true)}>
                  <Receipt className="size-5" aria-hidden />
                  Add expense
                </Button>
              )}
              {canCount && (
                <Button variant="secondary" onClick={() => navigate({ search: (prev) => ({ ...prev, count: true }), replace: true })} className={cx(!canExpense && 'col-span-2')}>
                  <Banknote className="size-5" aria-hidden />
                  {data.money.count ? 'Count again' : 'Count cash'}
                </Button>
              )}
            </div>
          )}

          <CashCard book={data} />

          <ListSection title={`Sales${data.sales.length ? ` · ${data.sales.length}` : ''}`}>
            {data.sales.length === 0 ? (
              <p className="px-4 py-6 text-center text-[14px] text-ink-muted">{isToday ? 'Sales recorded on Sell appear here straight away.' : 'Nothing was sold on this day.'}</p>
            ) : (
              data.sales.map((s) => {
                const voided = s.status === 'voided'
                return (
                  <LinkRow
                    key={s.id}
                    to="/day-book/sales/$saleId"
                    params={{ saleId: String(s.id) }}
                    search={{ date: search.date }}
                    title={<span className={cx(voided && 'text-ink-muted line-through')}>{saleName(s)}</span>}
                    subtitle={`${(s.lines ?? []).map((l) => l.description).join(', ')}`}
                    trailing={
                      <span className="block">
                        <span className={cx('tabular block text-[15px] font-semibold', voided ? 'text-ink-muted line-through' : 'text-plum')}>{formatKes(s.total_cents)}</span>
                        <span className="block text-[12px] text-ink-muted">{voided ? 'Voided' : `${paymentMethodsOf(s)} · ${timeOfDay(s.created_at)}`}</span>
                      </span>
                    }
                    chevron={false}
                  />
                )
              })
            )}
          </ListSection>

          <MoneySection
            title="Custom order payments"
            rows={data.order_payments.map((p) => ({
              key: `o${p.id}`,
              voided: p.voided,
              title: `${p.customer?.name ?? 'Customer'} · ${p.order.number}`,
              detail: `${p.method_label}${p.mpesa_code ? ` · ${p.mpesa_code}` : ''}${p.voided ? ` · voided: ${p.void_reason}` : ''}`,
              amount: p.amount_cents,
              sign: p.method === 'account' ? '' : '+',
            }))}
          />
          <MoneySection
            title="Paid towards debts"
            rows={data.account_payments.map((p) => ({
              key: `p${p.id}`,
              voided: p.voided,
              title: p.customer?.name ?? 'Customer',
              detail: `${p.method_label}${p.mpesa_code ? ` · ${p.mpesa_code}` : ''}${p.voided ? ` · voided: ${p.void_reason}` : ''}`,
              amount: p.amount_cents,
              sign: '+',
              onClick: canVoid && !p.voided ? () => setVoiding({ kind: 'payment', item: p }) : undefined,
            }))}
          />
          <MoneySection
            title="Returns"
            rows={data.returns.map((r) => ({
              key: `r${r.id}`,
              voided: false,
              title: `${r.customer_name} · ${r.items.map((i) => `${i.quantity} × ${i.description}`).join(', ')}`,
              detail: `${r.refund_label} · ${r.reason}`,
              amount: r.refund_cents,
              sign: r.refund_method === 'none' || r.refund_method === 'account' ? '' : '−',
            }))}
          />
          <MoneySection
            title="Expenses"
            rows={data.expenses.map((e) => ({
              key: `e${e.id}`,
              voided: e.voided,
              title: `${e.category_label}${e.paid_to ? ` · ${e.paid_to}` : ''}`,
              detail: `${e.method_label}${e.description ? ` · ${e.description}` : ''}${e.voided ? ` · voided: ${e.void_reason}` : ''}`,
              amount: e.amount_cents,
              sign: '−',
              onClick: canVoid && !e.voided ? () => setVoiding({ kind: 'expense', item: e }) : undefined,
            }))}
          />
        </>
      )}

      {adding && <ExpenseSheet onClose={() => setAdding(false)} />}
      {search.count && canCount && data && isToday && <CashCountSheet book={data} onClose={closeCount} />}
      {voiding && (
        <VoidSheet
          title={voiding.kind === 'payment' ? 'Void this payment?' : 'Void this expense?'}
          description={`${voiding.kind === 'payment' ? (voiding.item.customer?.name ?? '') : voiding.item.category_label} · ${formatKes(voiding.item.amount_cents)}`}
          explanation={
            voiding.kind === 'payment'
              ? 'The amount goes back onto what the customer owes. The payment stays in the book, crossed out, with your name and reason.'
              : 'It stops counting against the day. The expense stays in the book, crossed out, with your name and reason.'
          }
          onClose={() => setVoiding(null)}
          onVoid={async (reason) => {
            if (voiding.kind === 'payment') await api.voidAccountPayment(voiding.item.id, reason)
            else await api.voidExpense(voiding.item.id, reason)
            for (const queryKey of [['day-book'], ['customers'], ['dashboard']]) void qc.invalidateQueries({ queryKey })
            toast.success(voiding.kind === 'payment' ? 'Payment voided.' : 'Expense voided.')
            setVoiding(null)
          }}
        />
      )}
    </Screen>
  )
}

function DaySwitcher({ date, today, onGo }: { date: string; today: string; onGo: (d: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="Previous day" onClick={() => onGo(shiftDate(date, -1))} className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blush-100 text-plum active:bg-blush-200">
        <ChevronLeft className="size-6" />
      </button>
      <label className="relative flex min-h-12 min-w-0 flex-1 items-center justify-center rounded-2xl bg-blush-100 text-[16px] font-semibold text-plum">
        {dayLabel(date, today)}
        {/* The real date input sits invisibly on top, so a tap opens the phone's calendar. */}
        <input type="date" value={date} max={today} onChange={(e) => e.target.value && onGo(e.target.value)} aria-label="Choose a day" className="absolute inset-0 opacity-0" />
      </label>
      <button type="button" aria-label="Next day" disabled={date >= today} onClick={() => onGo(shiftDate(date, 1))} className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blush-100 text-plum active:bg-blush-200 disabled:opacity-35">
        <ChevronRight className="size-6" />
      </button>
    </div>
  )
}

function Totals({ book }: { book: DayBookData }) {
  const t = book.totals
  return (
    <section aria-label="Totals" className="mb-5 grid gap-2">
      <div className="rounded-3xl bg-plum p-5 text-white">
        <p className="text-[14px] font-semibold text-blush-300">Total sold</p>
        <p className="tabular mt-1 text-[34px] leading-none font-bold tracking-tight">{formatKes(t.total_cents)}</p>
        <p className="mt-2 text-[13px] text-blush-300">{plural(t.sales_count, 'sale')} recorded</p>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {PAYMENT_METHODS.map((m) => (
          <div key={m.key} className="rounded-2xl bg-white p-4">
            <dt className="text-[13px] font-semibold text-ink-muted">{m.label}</dt>
            <dd className={cx('tabular mt-1 text-[19px] font-bold', m.key === 'account' && t.by_method.account > 0 ? 'text-warn' : 'text-plum')}>{formatKes(t.by_method[m.key as PaymentMethod])}</dd>
          </div>
        ))}
      </dl>
      {(t.missing_mpesa_codes > 0 || t.below_asking_cents > 0 || t.voided_count > 0) && (
        <div className="flex flex-wrap gap-2 pt-1">
          {t.missing_mpesa_codes > 0 && <Pill tone="warn">{plural(t.missing_mpesa_codes, 'M-Pesa payment')} without a code</Pill>}
          {t.below_asking_cents > 0 && <Pill>{formatKes(t.below_asking_cents)} below asking</Pill>}
          {t.voided_count > 0 && <Pill tone="muted">{t.voided_count} voided</Pill>}
        </div>
      )}
    </section>
  )
}

function CashCard({ book }: { book: DayBookData }) {
  const m = book.money
  const count = m.count
  const out = m.expenses_out.cash + m.refunds_out.cash
  const cashIn = m.sales_in.cash + m.order_payments_in.cash + m.account_payments_in.cash
  return (
    <ListSection title="Cash drawer">
      <div className="px-4 py-4">
        <p className="text-[13px] font-semibold text-ink-muted">Should be in the drawer</p>
        <p className="tabular mt-1 text-[26px] leading-tight font-bold text-plum">{formatKes(m.expected_cash_cents)}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
          {formatKes(m.opening_cash_cents)} float + {formatKes(cashIn)} cash in
          {out > 0 && ` − ${formatKes(out)} paid out`}
        </p>
      </div>
      {count && (
        <div className={cx('px-4 py-3 text-[14px]', count.difference_cents === 0 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
          <p className="font-bold">
            Counted {formatKes(count.counted_cents)}
            {count.difference_cents === 0 ? ' · matches' : ` · ${count.difference_cents > 0 ? 'over' : 'short'} ${formatKes(Math.abs(count.difference_cents))}`}
          </p>
          <p className="text-[13px] text-ink-muted">
            {count.counted_by?.name}, {timeOfDay(count.created_at)}
            {count.kept_cents > 0 && ` · ${formatKes(count.kept_cents)} left for tomorrow`}
          </p>
        </div>
      )}
    </ListSection>
  )
}

interface MoneyRow {
  key: string
  voided: boolean
  title: string
  detail: string
  amount: number
  sign: string
  onClick?: () => void
}

/** Money in or out besides sales. Hidden on days with none. */
function MoneySection({ title, rows }: { title: string; rows: MoneyRow[] }) {
  if (rows.length === 0) return null
  return (
    <ListSection title={title}>
      {rows.map((r) => {
        const content = {
          title: <span className={cx(r.voided && 'text-ink-muted line-through')}>{r.title}</span>,
          subtitle: r.detail,
          trailing: (
            <span className={cx('tabular text-[15px] font-semibold', r.voided ? 'text-ink-muted line-through' : 'text-plum')}>
              {r.sign}
              {formatKes(r.amount)}
            </span>
          ) as ReactNode,
        }
        return r.onClick ? <ButtonRow key={r.key} onClick={r.onClick} {...content} chevron={false} /> : <InfoRow key={r.key} {...content} />
      })}
      {rows.some((r) => r.onClick) && <p className="px-4 py-2 text-[12px] text-ink-muted">Tap one to void it.</p>}
    </ListSection>
  )
}

function Placeholder() {
  return (
    <div className="grid h-full place-items-center p-8 text-center text-ink-muted">
      <div>
        <Receipt className="mx-auto mb-3 size-10 text-ink-faint" aria-hidden />
        <p className="text-[15px]">Choose a sale on the left to see it here.</p>
      </div>
    </div>
  )
}
