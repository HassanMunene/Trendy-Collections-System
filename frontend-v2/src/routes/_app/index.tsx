import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Banknote, CircleAlert, CircleCheck, Info, Receipt, RefreshCw, ShoppingBag, Smartphone, TriangleAlert, Wallet } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { HomeAlert, HomeMonth, HomeToday } from '../../api/types'
import { useCan, useCurrentUser } from '../../auth/useMe'
import { ButtonRow, InfoRow, LinkRow, ListSection, RowIcon } from '../../components/List'
import { ErrorNotice, IconButton, Loading } from '../../components/ui'
import { dayLabel, timeOfDay, todayInNairobi } from '../../day-book/dates'
import { Screen } from '../../layout/Screen'
import { appLink } from '../../lib/appLink'
import { cx } from '../../lib/cx'
import { PAYMENT_METHODS } from '../../lib/payments'
import { formatDate, formatKes, plural, quantityLabel } from '../../lib/units'

export const Route = createFileRoute('/_app/')({ component: Home })

function greeting() {
  const hour = Number(new Intl.DateTimeFormat('en-KE', { hour: 'numeric', hour12: false, timeZone: 'Africa/Nairobi' }).format(new Date()))
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

/** "+20%" or "−15%" against an earlier amount, or null when there is nothing to compare. */
function change(now: number, before: number): { text: string; up: boolean } | null {
  if (before <= 0) return null
  const pct = Math.round(((now - before) / before) * 100)
  return { text: `${pct >= 0 ? '+' : '−'}${Math.abs(pct)}%`, up: pct >= 0 }
}

const methodLabel = (m: string) => PAYMENT_METHODS.find((p) => p.key === m)?.label ?? m

/**
 * Home: the shop right now, for someone at the counter or checking from home. Today's money,
 * the drawer, anything that needs attention (each opens the exact record), then the rest.
 */
function Home() {
  const me = useCurrentUser()
  const canSell = useCan('sell')
  const { data, isLoading, error, refetch, isFetching } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard, refetchInterval: 60_000 })
  // Worked out once when Home opens; the greeting doesn't need to tick.
  const [heading] = useState(() => ({
    greeting: greeting(),
    date: new Intl.DateTimeFormat('en-KE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Nairobi' }).format(new Date()),
  }))

  return (
    <Screen
      title={`${heading.greeting}, ${me.name.split(' ')[0]}`}
      subtitle={heading.date}
      actions={
        <IconButton label="Refresh" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={cx('size-5', isFetching && 'animate-spin')} />
        </IconButton>
      }
    >
      {isLoading && <Loading />}
      {error && <ErrorNotice problem={toProblem(error)} onRetry={() => refetch()} />}

      {data && (
        <>
          {data.today && <Today today={data.today} canSell={canSell} />}
          <Attention alerts={data.attention} />

          {data.recent_sales && (
            <ListSection title="Latest sales" action={<SectionLink to="/day-book">Day book</SectionLink>}>
              {data.recent_sales.length === 0 ? (
                <InfoRow title="No sales yet" subtitle="Sales recorded on Sell show here." />
              ) : (
                data.recent_sales.map((s) => {
                  const voided = s.status === 'voided'
                  return (
                    <LinkRow
                      key={s.id}
                      to="/day-book/sales/$saleId"
                      params={{ saleId: String(s.id) }}
                      search={{ date: s.date === todayInNairobi() ? undefined : s.date }}
                      title={<span className={cx(voided && 'text-ink-muted line-through')}>{s.items}</span>}
                      subtitle={[s.date === todayInNairobi() ? timeOfDay(s.created_at) : dayLabel(s.date), s.customer, s.seller && `by ${s.seller}`].filter(Boolean).join(' · ')}
                      trailing={
                        <span className="block">
                          <span className={cx('tabular block text-[15px] font-semibold', voided ? 'text-ink-muted line-through' : 'text-plum')}>{formatKes(s.total_cents)}</span>
                          <span className="block text-[12px] text-ink-muted">{voided ? 'Voided' : s.methods.map(methodLabel).join(' + ')}</span>
                        </span>
                      }
                      chevron={false}
                    />
                  )
                })
              )}
            </ListSection>
          )}

          {data.work && data.work.length > 0 && (
            <ListSection title="Orders to make" action={<SectionLink to="/workroom">Workroom</SectionLink>}>
              {data.work.map((o) => (
                <LinkRow
                  key={o.id}
                  to="/workroom/orders/$orderId"
                  params={{ orderId: String(o.id) }}
                  title={o.customer ?? o.number}
                  subtitle={o.items}
                  trailing={
                    <span className="block text-right text-[12px]">
                      <span className={cx('block font-semibold', o.overdue ? 'text-danger' : 'text-ink')}>
                        {o.overdue ? 'Late, due' : 'Due'} {formatDate(o.due_on)}
                      </span>
                      <span className="text-ink-muted">{o.status === 'taken' ? 'Not started' : 'Being made'}</span>
                    </span>
                  }
                  chevron={false}
                />
              ))}
            </ListSection>
          )}

          {data.month && <Month month={data.month} />}
        </>
      )}
    </Screen>
  )
}

function Today({ today, canSell }: { today: HomeToday; canSell: boolean }) {
  const canCount = useCan('close_day')
  const vs = change(today.sales_cents, today.last_week_same_time_cents)
  const count = today.count
  const tiles: [string, number, ReactNode][] = [
    ['Cash in', today.in_by_method.cash, <Banknote key="c" className="size-4" />],
    ['Send money', today.in_by_method.send_money, <Smartphone key="s" className="size-4" />],
    ['Paybill', today.in_by_method.paybill, <Wallet key="p" className="size-4" />],
    ['Spent', today.expenses_cents, <Receipt key="e" className="size-4" />],
  ]
  return (
    <section className="mb-6 grid gap-2">
      <div className="rounded-3xl bg-plum p-5 text-white">
        <p className="text-[14px] font-semibold text-blush-300">Sold today</p>
        <p className="tabular mt-1 text-[36px] leading-none font-bold tracking-tight">{formatKes(today.sales_cents)}</p>
        <p className="mt-2 text-[13px] text-blush-300">
          {plural(today.sales_count, 'sale')}
          {vs && (
            <>
              {' · '}
              <span className={cx('font-semibold', vs.up ? 'text-[#9fdcb3]' : 'text-[#f3a99d]')}>{vs.text}</span> on last {today.last_week_weekday}
            </>
          )}
        </p>
        {canSell && (
          <Link to="/sell" className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white text-[16px] font-semibold text-plum active:bg-blush-200">
            <ShoppingBag className="size-5" aria-hidden />
            New sale
          </Link>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-2">
        {tiles.map(([label, cents, icon]) => (
          <div key={label} className="rounded-2xl bg-white p-4">
            <dt className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-muted">
              {icon}
              {label}
            </dt>
            <dd className="tabular mt-1.5 text-[19px] font-bold text-plum">{formatKes(cents)}</dd>
          </div>
        ))}
      </dl>

      <div className="flex items-center gap-3 rounded-2xl bg-white p-4">
        <div className="min-w-0 flex-1">
          {count ? (
            <>
              <p className="text-[13px] font-semibold text-ink-muted">Cash counted{count.counted_by ? ` by ${count.counted_by}` : ''}</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="tabular text-[19px] font-bold text-plum">{formatKes(count.counted_cents)}</span>
                <span className={cx('text-[13px] font-semibold', count.difference_cents === 0 ? 'text-success' : 'text-danger')}>
                  {count.difference_cents === 0 ? 'Matches' : `${formatKes(Math.abs(count.difference_cents))} ${count.difference_cents < 0 ? 'short' : 'over'}`}
                </span>
              </p>
            </>
          ) : (
            <>
              <p className="text-[13px] font-semibold text-ink-muted">Should be in the drawer</p>
              <p className="tabular mt-1 text-[19px] font-bold text-plum">{formatKes(today.expected_cash_cents)}</p>
            </>
          )}
          {today.put_on_account_cents > 0 && <p className="mt-1 text-[12px] text-ink-muted">{formatKes(today.put_on_account_cents)} given on "to pay" today.</p>}
        </div>
        {canCount && !count && (
          <Link to="/day-book" search={{ count: true }} className="inline-flex min-h-11 shrink-0 items-center rounded-2xl border border-line px-4 text-[15px] font-semibold text-plum active:bg-blush-100">
            Count cash
          </Link>
        )}
      </div>
    </section>
  )
}

const ALERT_ICONS = {
  danger: { tone: 'danger', icon: <CircleAlert className="size-5" /> },
  warn: { tone: 'warn', icon: <TriangleAlert className="size-5" /> },
  info: { tone: 'plum', icon: <Info className="size-5" /> },
} as const

function Attention({ alerts }: { alerts: HomeAlert[] }) {
  const navigate = useNavigate()
  return (
    <ListSection title={alerts.length ? `Needs attention · ${alerts.length}` : 'Needs attention'}>
      {alerts.length === 0 ? (
        <InfoRow
          leading={
            <RowIcon tone="success">
              <CircleCheck className="size-5" />
            </RowIcon>
          }
          title="All good"
          subtitle="Nothing needs you right now."
        />
      ) : (
        alerts.map((a) => (
          <ButtonRow
            key={a.key + a.link}
            onClick={() => navigate({ href: appLink(a.link) })}
            leading={<RowIcon tone={ALERT_ICONS[a.tone].tone}>{ALERT_ICONS[a.tone].icon}</RowIcon>}
            title={<span className="whitespace-normal">{a.title}</span>}
            subtitle={<span className="whitespace-normal">{a.detail}</span>}
          />
        ))
      )}
    </ListSection>
  )
}

function Month({ month }: { month: HomeMonth }) {
  const vs = change(month.sales_cents, month.last_month_same_time_cents)
  const best = month.best_seller_week
  return (
    <ListSection title={`${month.name} so far`} action={<SectionLink to="/reports">Reports</SectionLink>}>
      <div className="px-4 py-3.5">
        <p className="tabular text-[24px] leading-tight font-bold text-plum">{formatKes(month.sales_cents)}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
          {vs ? (
            <>
              <span className={cx('font-bold', vs.up ? 'text-success' : 'text-danger')}>{vs.text}</span> on {month.last_month_name} by this date ({formatKes(month.last_month_same_time_cents)})
            </>
          ) : (
            `Nothing sold in ${month.last_month_name} by this date.`
          )}
        </p>
      </div>
      <InfoRow title={best ? best.name : 'Nothing sold this week'} subtitle={best ? `Best seller this week · ${quantityLabel(best.quantity, best.unit)} · ${formatKes(best.total_cents)}` : 'Best seller this week'} />
      <InfoRow
        title={month.owing_customers > 0 ? <span className="tabular text-danger">{formatKes(month.owed_cents)} owed to the shop</span> : 'Nobody owes anything'}
        subtitle={
          month.owing_customers > 0
            ? `${plural(month.owing_customers, 'customer')}${month.top_debtor ? `, most by ${month.top_debtor.name} (${formatKes(month.top_debtor.owed_cents)})` : ''}`
            : undefined
        }
      />
    </ListSection>
  )
}

function SectionLink({ to, children }: { to: '/day-book' | '/workroom' | '/reports'; children: ReactNode }) {
  return (
    <Link to={to} className="-my-2 inline-flex min-h-11 items-center px-1 text-[14px] font-semibold text-rose-dark">
      {children}
    </Link>
  )
}
