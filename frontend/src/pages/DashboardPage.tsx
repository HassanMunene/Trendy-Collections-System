import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { Dashboard, HomeAlert, HomeMonth, HomeSale, HomeToday, HomeWork } from '../api/types'
import { useCan, useCurrentUser } from '../auth/useMe'
import { MovementRow } from '../components/MovementRow'
import { RollCard } from '../components/RollCard'
import {
    AlertTriangleIcon,
    AuditIcon,
    BanknoteIcon,
    CartIcon,
    CheckCircleIcon,
    ChevronRightIcon,
    RollIcon,
    type IconProps,
} from '../components/icons'
import { Button, ButtonLink, Card, EmptyState, ErrorNotice, Loading, Pill } from '../components/ui'
import { cx } from '../lib/cx'
import { PAYMENT_METHODS } from '../lib/payments'
import { quantityLabel } from '../lib/useCatalogue'
import { formatDate, formatKes, formatMetres, plural } from '../lib/units'

function greeting() {
    const hour = Number(new Intl.DateTimeFormat('en-KE', { hour: 'numeric', hour12: false, timeZone: 'Africa/Nairobi' }).format(new Date()))
    return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

const clock = new Intl.DateTimeFormat('en-KE', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi' })
const methodLabel = (m: string) => PAYMENT_METHODS.find((p) => p.key === m)?.label ?? m

/** "+20%" / "−15%" compared with an earlier amount, or null when there is nothing to compare. */
function change(now: number, before: number): { text: string; up: boolean } | null {
    if (before <= 0) return null
    const pct = Math.round(((now - before) / before) * 100)
    return { text: `${pct >= 0 ? '+' : '−'}${Math.abs(pct)}%`, up: pct >= 0 }
}

/**
 * Home: what the shop is doing right now, for someone checking from home. Today's money first,
 * then anything that needs attention (each line opens the exact record). A phone then reads latest
 * sales and work waiting before the month and stock; from md the cards pair up as they always did.
 */
export function DashboardPage() {
    const me = useCurrentUser()
    const canSell = useCan('sell')
    const { data, isLoading, error, refetch, dataUpdatedAt, isFetching } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard, refetchInterval: 60_000 })

    return (
        <>
            {/* Home owns its own title on phones: the app bar drops "Home", so the greeting is the only header. */}
            <header className="flex flex-wrap items-end justify-between gap-3 pt-4 pb-4 sm:pt-6 sm:pb-5 md:pt-7">
                <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                    <h1 className="text-[20px] leading-tight font-semibold tracking-tight text-plum md:font-display md:text-3xl md:font-normal md:tracking-normal">
                        {greeting()}, {me.name.split(' ')[0]}
                    </h1>
                    <p className="mt-1 flex min-h-6 flex-wrap items-center gap-x-2 text-[13px] text-ink-muted md:text-sm">
                        <span>Here is the shop right now.</span>
                        {dataUpdatedAt ? (
                            <button
                                type="button"
                                onClick={() => refetch()}
                                disabled={isFetching}
                                className="-my-2 inline-flex min-h-11 items-center rounded-lg px-1.5 text-[13px] font-semibold text-rose-dark transition select-none active:bg-blush-100 disabled:opacity-60"
                            >
                                {isFetching ? 'Updating…' : `Updated ${clock.format(dataUpdatedAt)} · Refresh`}
                            </button>
                        ) : null}
                    </p>
                </div>
                {canSell && (
                    <ButtonLink to="/sell" className="w-full sm:w-auto">
                        <CartIcon size={18} />
                        New sale
                    </ButtonLink>
                )}
            </header>

            {isLoading && <Loading />}
            {error && <ErrorNotice problem={toProblem(error)} onRetry={() => refetch()} />}

            {data && (
                // Phones read top-down in the order the shop checks in; from md the same cards pair up as before.
                <div className="grid gap-4 md:grid-cols-2">
                    {data.today && (
                        <div className="order-1">
                            <TodayCard today={data.today} />
                        </div>
                    )}
                    <div className="order-2">
                        <AttentionCard alerts={data.attention} />
                    </div>
                    {data.recent_sales && (
                        <div className="order-3 md:order-4">
                            <RecentSales sales={data.recent_sales} />
                        </div>
                    )}
                    {data.work && data.work.length > 0 && (
                        <div className="order-4 md:order-5 md:col-span-2">
                            <WorkCard work={data.work} />
                        </div>
                    )}
                    {data.month && (
                        <div className="order-5 md:order-3">
                            <MonthCard month={data.month} />
                        </div>
                    )}
                    <div className="order-6 md:col-span-2">
                        <StockSection data={data} />
                    </div>
                </div>
            )}
        </>
    )
}

function TodayCard({ today }: { today: HomeToday }) {
    const vs = change(today.sales_cents, today.last_week_same_time_cents)
    const count = today.count
    const money: [string, number][] = [
        ['Cash in', today.in_by_method.cash],
        ['Send money in', today.in_by_method.send_money],
        ['Paybill in', today.in_by_method.paybill],
        ['Spent', today.expenses_cents],
    ]

    return (
        <Card title="Today" action={<CardLink to="/day-book">Day book</CardLink>}>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <strong className="tabular text-[40px] leading-none font-semibold tracking-tight text-plum md:font-display md:text-4xl md:leading-tight md:font-normal">{formatKes(today.sales_cents)}</strong>
                <span className="text-[13px] text-ink-muted md:text-sm">sold · {plural(today.sales_count, 'sale')}</span>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-muted md:mt-1 md:text-sm">
                {vs ? (
                    <>
                        <span className={cx('font-bold', vs.up ? 'text-success' : 'text-danger')}>{vs.text}</span> on last {today.last_week_weekday} by this time (
                        {formatKes(today.last_week_same_time_cents)})
                    </>
                ) : (
                    `Nothing sold last ${today.last_week_weekday} by this time.`
                )}
            </p>

            {/* Phone: flat figures in two columns, no tinted chips. Desktop keeps its box. */}
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4 md:gap-2 md:rounded-xl md:bg-blush-50 md:px-3 md:py-2">
                {money.map(([label, cents]) => (
                    <div key={label}>
                        <dt className="text-[11px] font-semibold tracking-[0.06em] text-ink-muted uppercase md:text-xs md:tracking-normal md:normal-case">{label}</dt>
                        <dd className="tabular text-sm font-semibold text-plum">{formatKes(cents)}</dd>
                    </div>
                ))}
            </dl>

            <p className="mt-3 text-[13px] leading-relaxed md:border-t md:border-line-soft md:pt-3 md:text-sm">
                {count ? (
                    <>
                        Day closed: {formatKes(count.counted_cents)} counted{count.counted_by ? ` by ${count.counted_by}` : ''}
                        {count.difference_cents === 0 ? (
                            <span className="font-semibold text-success">, matches.</span>
                        ) : (
                            <span className="font-semibold text-danger">
                                , {formatKes(Math.abs(count.difference_cents))} {count.difference_cents < 0 ? 'short' : 'over'}.
                            </span>
                        )}
                    </>
                ) : (
                    <>
                        The drawer should hold <strong className="tabular text-plum">{formatKes(today.expected_cash_cents)}</strong> now.
                    </>
                )}
                {today.put_on_account_cents > 0 && <span className="block text-xs text-ink-muted">{formatKes(today.put_on_account_cents)} given on "to pay" today.</span>}
            </p>
        </Card>
    )
}

const ALERT_TONES: Record<HomeAlert['tone'], { dot: string; icon: (p: IconProps) => React.JSX.Element }> = {
    danger: { dot: 'bg-danger-soft text-danger', icon: AlertTriangleIcon },
    warn: { dot: 'bg-amber-100 text-amber-800', icon: AlertTriangleIcon },
    info: { dot: 'bg-blush-100 text-rose-dark', icon: BanknoteIcon },
}

function AttentionCard({ alerts }: { alerts: HomeAlert[] }) {
    return (
        <Card title="Needs attention" action={alerts.length > 0 ? <Pill tone="warn">{alerts.length}</Pill> : undefined}>
            {alerts.length === 0 ? (
                <div className="-mx-1 flex items-center gap-3 py-1 text-success md:mx-0 md:rounded-xl md:bg-success-soft md:p-4">
                    <CheckCircleIcon />
                    <span className="text-[15px] font-semibold md:text-base">All good. Nothing needs you right now.</span>
                </div>
            ) : (
                <ul className="-mx-2 divide-y divide-line-soft">
                    {alerts.map((a) => {
                        const tone = ALERT_TONES[a.tone]
                        return (
                            <li key={a.key}>
                                <Link to={a.link} className="flex min-h-14 items-start gap-3 rounded-lg px-2 py-3.5 transition select-none active:bg-blush-50 md:min-h-0 md:py-3 md:hover:bg-blush-50">
                                    <span className={cx('mt-0.5 grid size-8 flex-none place-items-center rounded-full', tone.dot)}>
                                        <tone.icon size={16} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-[15px] font-semibold text-plum md:text-base">{a.title}</span>
                                        <span className="block text-[13px] text-ink-muted md:text-sm">{a.detail}</span>
                                    </span>
                                    <ChevronRightIcon className="mt-1.5 size-4 flex-none text-ink-faint" />
                                </Link>
                            </li>
                        )
                    })}
                </ul>
            )}
        </Card>
    )
}

function MonthCard({ month }: { month: HomeMonth }) {
    const vs = change(month.sales_cents, month.last_month_same_time_cents)
    const best = month.best_seller_week
    return (
        <Card title={`${month.name} so far`} action={<CardLink to="/reports">Reports</CardLink>}>
            <strong className="tabular block text-[32px] leading-tight font-semibold tracking-tight text-plum md:text-3xl">{formatKes(month.sales_cents)}</strong>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted md:text-sm">
                {vs ? (
                    <>
                        <span className={cx('font-bold', vs.up ? 'text-success' : 'text-danger')}>{vs.text}</span> on {month.last_month_name} by this date (
                        {formatKes(month.last_month_same_time_cents)})
                    </>
                ) : (
                    `No sales recorded in ${month.last_month_name} by this date.`
                )}
            </p>
            <dl className="mt-4 grid gap-4 border-t border-line-soft pt-3 text-sm md:gap-3">
                <Row label="Best seller this week">
                    {best ? (
                        <>
                            <span className="font-semibold text-plum">{best.name}</span>
                            <span className="block text-xs text-ink-muted">
                                {quantityLabel(best.quantity, best.unit)} · {formatKes(best.total_cents)}
                            </span>
                        </>
                    ) : (
                        <span className="text-ink-muted">Nothing sold this week</span>
                    )}
                </Row>
                <Row label="Owed to the shop">
                    {month.owing_customers > 0 ? (
                        <Link to="/customers?owing=1" className="-my-1 inline-block py-1 hover:underline md:my-0 md:py-0">
                            <span className="tabular font-semibold text-danger">{formatKes(month.owed_cents)}</span>
                            <span className="block text-xs text-ink-muted">
                                {plural(month.owing_customers, 'customer')}
                                {month.top_debtor && `, most by ${month.top_debtor.name} (${formatKes(month.top_debtor.owed_cents)})`}
                            </span>
                        </Link>
                    ) : (
                        <span className="text-ink-muted">Nobody owes anything</span>
                    )}
                </Row>
            </dl>
        </Card>
    )
}

/** A label and its figure: stacked on phones, side by side from md. */
function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="grid gap-0.5 md:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] md:gap-3">
            <dt className="text-[13px] text-ink-muted md:text-sm">{label}</dt>
            <dd className="min-w-0">{children}</dd>
        </div>
    )
}

/** A card-header action ("Day book", "Reports"): a full 44px tap target on phones, a text link on desktop. */
function CardLink({ to, children }: { to: string; children: ReactNode }) {
    return (
        <Link
            to={to}
            className="-mr-1.5 inline-flex min-h-11 items-center rounded-lg px-1.5 text-[13px] font-bold text-rose-dark transition select-none active:bg-blush-100 md:mr-0 md:min-h-0 md:px-0 md:text-sm md:hover:underline"
        >
            {children}
        </Link>
    )
}

function RecentSales({ sales }: { sales: HomeSale[] }) {
    return (
        <Card title="Latest sales" action={<CardLink to="/day-book">Day book</CardLink>}>
            {sales.length === 0 ? (
                <p className="py-4 text-center text-sm text-ink-muted">No sales recorded yet.</p>
            ) : (
                <ul className="-mx-2 divide-y divide-line-soft">
                    {sales.map((s) => {
                        const voided = s.status === 'voided'
                        return (
                            <li key={s.id}>
                                <Link to={`/day-book?date=${s.date}&sale=${s.id}`} className="flex items-start justify-between gap-3 rounded-lg px-2 py-3 transition select-none active:bg-blush-50 md:py-2.5 md:hover:bg-blush-50">
                                    <span className="min-w-0">
                                        <span className={cx('block truncate text-[15px] font-semibold', voided ? 'text-ink-muted line-through' : 'text-plum')}>{s.items}</span>
                                        <span className="block truncate text-xs text-ink-muted">
                                            {formatDate(s.date) === formatDate(new Date().toISOString()) ? clock.format(new Date(s.created_at)) : formatDate(s.date)}
                                            {s.customer && ` · ${s.customer}`}
                                            {s.seller && ` · by ${s.seller}`}
                                        </span>
                                    </span>
                                    <span className="flex-none text-right">
                                        <span className={cx('tabular block text-[15px] font-semibold', voided && 'text-ink-muted line-through')}>{formatKes(s.total_cents)}</span>
                                        <span className="block text-xs text-ink-muted">{voided ? 'Voided' : s.methods.map(methodLabel).join(' + ')}</span>
                                    </span>
                                </Link>
                            </li>
                        )
                    })}
                </ul>
            )}
        </Card>
    )
}

function WorkCard({ work }: { work: HomeWork[] }) {
    return (
        <Card title="Orders to make" action={<CardLink to="/orders">All orders</CardLink>}>
            <ul className="-mx-2 divide-y divide-line-soft">
                {work.map((o) => (
                    <li key={o.id}>
                        <Link to={`/orders?order=${o.id}`} className="flex items-start justify-between gap-3 rounded-lg px-2 py-3 transition select-none active:bg-blush-50 md:py-2.5 md:hover:bg-blush-50">
                            <span className="min-w-0">
                                <span className="block text-[15px] font-semibold text-plum">{o.customer}</span>
                                <span className="block truncate text-xs text-ink-muted">{o.items}</span>
                            </span>
                            <span className="flex-none text-right text-xs">
                                <span className={cx('block font-semibold', o.overdue ? 'text-danger' : 'text-ink')}>
                                    {o.overdue ? 'Late, was due' : 'Due'} {formatDate(o.due_on)}
                                </span>
                                <span className="text-ink-muted">{o.status === 'taken' ? 'Not started' : 'Being made'}</span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </Card>
    )
}

function StockSection({ data }: { data: Dashboard }) {
    const canReceive = useCan('receive_stock')
    const canAudit = useCan('view_audit')
    const [params, setParams] = useSearchParams()
    const openReceive = () => {
        const next = new URLSearchParams(params)
        next.set('receive', '1')
        setParams(next)
    }

    return (
        <section className="mt-2 grid gap-4">
            <h2 className="font-display text-xl text-plum">Stock</h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 md:gap-3 lg:grid-cols-4">
                <StatCard label="Fabric in stock" value={formatMetres(data.balance_cm)} note={plural(data.active_rolls, 'roll')} to="/rolls" icon={RollIcon} />
                <StatCard
                    label="Rolls running low"
                    value={String(data.low_rolls.length)}
                    note="at their alert level"
                    to="/rolls?low=1"
                    icon={AlertTriangleIcon}
                    tone={data.low_rolls.length > 0 ? 'warn' : 'default'}
                />
                <StatCard
                    label="Count corrections today"
                    value={String(data.corrections_today)}
                    note="stock changed by hand"
                    to={canAudit ? '/audit' : undefined}
                    icon={AuditIcon}
                    tone={data.corrections_today > 0 ? 'warn' : 'default'}
                />
                {data.stock_value_cents !== undefined && (
                    <StatCard
                        label="Stock at cost"
                        value={formatKes(data.stock_value_cents)}
                        note="fabric left, at purchase price"
                        icon={BanknoteIcon}
                        className="hidden md:block"
                    />
                )}
            </div>

            {data.active_rolls === 0 ? (
                <EmptyState title="No rolls recorded yet" action={canReceive ? <Button onClick={openReceive}>Receive stock</Button> : undefined}>
                    Start by recording each roll in the shop. Measure it, give it a tag, and the system will track every metre from then on.
                </EmptyState>
            ) : (
                <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
                    <div className="grid content-start gap-4">
                        {data.low_products.length > 0 && (
                            <Card title="Products running low" action={<CardLink to="/products?show=low">Products</CardLink>}>
                                <ul className="divide-y divide-line-soft">
                                    {data.low_products.map((p) => (
                                        <li key={p.id} className="flex items-center justify-between gap-3 py-3.5 md:py-3">
                                            <span className="truncate font-semibold text-plum">{p.name}</span>
                                            <Pill tone="warn">{quantityLabel(p.quantity, p.unit)} left</Pill>
                                        </li>
                                    ))}
                                </ul>
                            </Card>
                        )}
                        <Card title="Fabric by category">
                            <ul className="divide-y divide-line-soft">
                                {data.by_category.map((c) => (
                                    <li key={c.id}>
                                        <Link
                                            to={`/rolls?category_id=${c.id}`}
                                            className="-mx-2 flex min-h-14 items-center justify-between gap-3 rounded-lg px-2 py-3 transition select-none active:bg-blush-50 md:min-h-0 md:hover:bg-blush-50"
                                        >
                                            <span className="font-semibold">{c.name}</span>
                                            <span className="tabular text-right">
                                                <span className="font-semibold">{formatMetres(c.balance_cm)}</span>
                                                <span className="block text-xs text-ink-muted">{plural(c.rolls, 'roll')}</span>
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </Card>
                        {data.low_rolls.length > 0 && (
                            <Card title="Rolls running low" action={<CardLink to="/rolls?low=1">See all</CardLink>}>
                                <div className="grid gap-2">
                                    {data.low_rolls.slice(0, 5).map((r) => (
                                        <RollCard key={r.id} roll={r} />
                                    ))}
                                </div>
                            </Card>
                        )}
                    </div>
                    <div className="grid content-start gap-4">
                        <Card title="Latest stock activity">
                            <ul className="divide-y divide-line-soft">
                                {data.recent_movements.map((m) => (
                                    <MovementRow key={m.id} movement={m} showRoll />
                                ))}
                            </ul>
                        </Card>
                        {/* Costing figure: it belongs under the stock detail on a phone, not in the counter row. */}
                        {data.stock_value_cents !== undefined && (
                            <div className="flex items-baseline justify-between gap-3 pt-1 md:hidden">
                                <span className="text-[13px] text-ink-muted">Stock at cost</span>
                                <span className="tabular text-sm font-semibold text-plum">{formatKes(data.stock_value_cents)}</span>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </section>
    )
}

type StatTone = 'default' | 'warn' | 'success'

const statTones: Record<StatTone, { icon: string; value: string }> = {
    default: { icon: 'bg-blush-100 text-rose-dark', value: 'text-plum' },
    warn: { icon: 'bg-amber-100 text-amber-800', value: 'text-amber-800' },
    success: { icon: 'bg-success-soft text-success', value: 'text-success' },
}

function StatCard({
    label,
    value,
    note,
    to,
    icon: Icon,
    tone = 'default',
    className,
}: {
    label: string
    value: string
    note: string
    to?: string
    icon: (props: IconProps) => React.JSX.Element
    tone?: StatTone
    className?: string
}) {
    const body = (
        <>
            <div className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-semibold text-ink-muted md:text-sm">{label}</span>
                <span className={cx('grid size-7 flex-none place-items-center rounded-full md:size-9', statTones[tone].icon)}>
                    <Icon size={18} />
                </span>
            </div>
            <strong className={cx('tabular mt-2 block text-[19px] leading-tight font-semibold tracking-tight break-words md:mt-3 md:text-2xl', statTones[tone].value)}>{value}</strong>
            <span className="mt-0.5 block text-[11px] text-ink-muted md:mt-1 md:text-xs">{note}</span>
        </>
    )
    // On phones a stat is a bare figure on the page; the bordered card returns from md.
    const cls = cx('select-none md:min-h-32 md:rounded-2xl md:border md:border-line-soft md:bg-white md:p-4 md:shadow-card', className)
    return to ? (
        <Link to={to} className={cx(cls, 'transition active:opacity-70 md:hover:border-plum-300')}>
            {body}
        </Link>
    ) : (
        <div className={cls}>{body}</div>
    )
}
