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
    ArrowRightIcon,
    AuditIcon,
    BanknoteIcon,
    CardIcon,
    CartIcon,
    CheckCircleIcon,
    ChevronRightIcon,
    ClockIcon,
    PhoneIcon,
    ReceiptIcon,
    RollIcon,
    TagIcon,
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
 * then anything that needs attention (each line opens the exact record). Phones get their own
 * stacked layout (PhoneHome); from md the cards pair up in a grid.
 */
export function DashboardPage() {
    const me = useCurrentUser()
    const canSell = useCan('sell')
    const { data, isLoading, error, refetch, dataUpdatedAt, isFetching } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard, refetchInterval: 60_000 })

    const refresh = dataUpdatedAt ? (
        <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="-my-2 inline-flex min-h-11 items-center rounded-lg px-1.5 text-[13px] font-semibold text-rose-dark transition select-none active:bg-blush-100 disabled:opacity-60"
        >
            {isFetching ? 'Updating…' : `Updated ${clock.format(dataUpdatedAt)} · Refresh`}
        </button>
    ) : null

    return (
        <>
            {/* Phone: a "today at a glance" header; the app bar above already says "Home". */}
            <header className="pt-5 pb-4 md:hidden">
                <p className={eyebrow}>Today at a glance</p>
                <h1 className="mt-1.5 text-[26px] leading-tight font-bold tracking-tight text-plum">
                    {greeting()}, {me.name.split(' ')[0]}
                </h1>
                <p className="mt-0.5 flex min-h-6 flex-wrap items-center gap-x-2 text-[14px] text-ink-muted">
                    <span>Here is the shop right now.</span>
                    {refresh}
                </p>
            </header>

            {/* Laptop / tablet header */}
            <header className="hidden flex-wrap items-end justify-between gap-3 pt-7 pb-5 md:flex">
                <div className="min-w-0 flex-1">
                    <h1 className="font-display text-3xl leading-tight text-plum">
                        {greeting()}, {me.name.split(' ')[0]}
                    </h1>
                    <p className="mt-1 flex min-h-6 flex-wrap items-center gap-x-2 text-sm text-ink-muted">
                        <span>Here is the shop right now.</span>
                        {refresh}
                    </p>
                </div>
                {canSell && (
                    <ButtonLink to="/sell">
                        <CartIcon size={18} />
                        New sale
                    </ButtonLink>
                )}
            </header>

            {isLoading && <Loading />}
            {error && <ErrorNotice problem={toProblem(error)} onRetry={() => refetch()} />}

            {data && <PhoneHome data={data} canSell={canSell} />}

            {data && (
                <div className="hidden gap-4 md:grid md:grid-cols-2">
                    {data.today && (
                        <div className="order-1">
                            <TodayCard today={data.today} />
                        </div>
                    )}
                    <div className="order-2">
                        <AttentionCard alerts={data.attention} />
                    </div>
                    {data.recent_sales && (
                        <div className="order-4">
                            <RecentSales sales={data.recent_sales} />
                        </div>
                    )}
                    {data.work && data.work.length > 0 && (
                        <div className="order-5 col-span-2">
                            <WorkCard work={data.work} />
                        </div>
                    )}
                    {data.month && (
                        <div className="order-3">
                            <MonthCard month={data.month} />
                        </div>
                    )}
                    <div className="order-6 col-span-2">
                        <StockSection data={data} />
                    </div>
                </div>
            )}
        </>
    )
}

/* ---------------------------------------------------------------------------------------------
 * Phone home. Read top-down in the order the shop checks in: today's money, the drawer, anything
 * that needs attention, latest sales, orders, the month, then stock. Desktop keeps the card grid.
 * ------------------------------------------------------------------------------------------- */

const eyebrow = 'text-[11px] font-bold tracking-[0.09em] text-ink-muted uppercase'
const tile = 'rounded-xl border border-line-soft bg-white'

function PhoneHome({ data, canSell }: { data: Dashboard; canSell: boolean }) {
    return (
        <div className="grid gap-7 md:hidden">
            {data.today ? (
                <div className="grid gap-3">
                    <TodayHero today={data.today} canSell={canSell} />
                    <MoneyTiles today={data.today} />
                    <DrawerTile today={data.today} />
                </div>
            ) : (
                canSell && (
                    <ButtonLink to="/sell" className="w-full">
                        <CartIcon size={18} />
                        New sale
                    </ButtonLink>
                )
            )}

            <PhoneSection title="Needs attention" count={data.attention.length}>
                {data.attention.length === 0 ? (
                    <div className="flex items-center gap-3 rounded-xl bg-success-soft px-4 py-4 text-success">
                        <CheckCircleIcon size={20} />
                        <span className="text-[14px] font-semibold">All good. Nothing needs you right now.</span>
                    </div>
                ) : (
                    <ul className={cx(tile, 'divide-y divide-line-soft overflow-hidden')}>
                        {data.attention.map((a) => {
                            const tone = ALERT_TONES[a.tone]
                            return (
                                <li key={a.key}>
                                    <Link to={a.link} className="flex min-h-14 items-start gap-3 px-3.5 py-3.5 transition select-none active:bg-blush-50">
                                        <span className={cx('grid size-8 flex-none place-items-center rounded-full', tone.dot)}>
                                            <tone.icon size={16} />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-[15px] font-semibold text-plum">{a.title}</span>
                                            <span className="block text-[13px] text-ink-muted">{a.detail}</span>
                                        </span>
                                        <ChevronRightIcon className="mt-1.5 size-4 flex-none text-ink-faint" />
                                    </Link>
                                </li>
                            )
                        })}
                    </ul>
                )}
            </PhoneSection>

            {data.recent_sales && (
                <PhoneSection title="Latest sales" action={<SectionLink to="/day-book">Day book</SectionLink>}>
                    <div className="border-t border-line-soft">
                        {data.recent_sales.length === 0 ? (
                            <p className="py-5 text-center text-[14px] text-ink-muted">No sales recorded yet.</p>
                        ) : (
                            <ul className="divide-y divide-line-soft">
                                {data.recent_sales.map((s) => {
                                    const voided = s.status === 'voided'
                                    return (
                                        <li key={s.id}>
                                            <Link to={`/day-book?date=${s.date}&sale=${s.id}`} className="-mx-2 flex items-start justify-between gap-3 rounded-lg px-2 py-3 transition select-none active:bg-blush-50">
                                                <span className="min-w-0">
                                                    <span className={cx('block truncate text-[15px] font-semibold', voided ? 'text-ink-muted line-through' : 'text-plum')}>{s.items}</span>
                                                    <span className="block truncate text-xs text-ink-muted">
                                                        {formatDate(s.date) === formatDate(new Date().toISOString()) ? clock.format(new Date(s.created_at)) : formatDate(s.date)}
                                                        {s.customer && ` · ${s.customer}`}
                                                        {s.seller && ` · by ${s.seller}`}
                                                    </span>
                                                </span>
                                                <span className="flex-none text-right">
                                                    <span className={cx('tabular block text-[15px] font-semibold', voided ? 'text-ink-muted line-through' : 'text-plum')}>{formatKes(s.total_cents)}</span>
                                                    <span className="block text-xs text-ink-muted">{voided ? 'Voided' : s.methods.map(methodLabel).join(' + ')}</span>
                                                </span>
                                            </Link>
                                        </li>
                                    )
                                })}
                            </ul>
                        )}
                    </div>
                </PhoneSection>
            )}

            {data.work && data.work.length > 0 && (
                <PhoneSection title="Orders to make" action={<SectionLink to="/orders">All orders</SectionLink>}>
                    <ul className={cx(tile, 'divide-y divide-line-soft overflow-hidden')}>
                        {data.work.map((o) => (
                            <li key={o.id}>
                                <Link to={`/orders?order=${o.id}`} className="flex items-start justify-between gap-3 px-3.5 py-3 transition select-none active:bg-blush-50">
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
                </PhoneSection>
            )}

            {data.month && <PhoneMonth month={data.month} />}

            <PhoneStock data={data} />
        </div>
    )
}

function PhoneSection({ title, action, count, children }: { title: string; action?: ReactNode; count?: number; children: ReactNode }) {
    return (
        <section>
            <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
                <h2 className={cx(eyebrow, 'flex items-center gap-2')}>
                    {title}
                    {count ? <Pill tone="warn">{count}</Pill> : null}
                </h2>
                {action}
            </div>
            {children}
        </section>
    )
}

/** "Day book →": a full 44px tap target in the section header. */
function SectionLink({ to, children }: { to: string; children: ReactNode }) {
    return (
        <Link to={to} className="-mr-1.5 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1.5 text-[14px] font-semibold text-plum transition select-none active:bg-blush-100">
            {children}
            <ArrowRightIcon size={16} />
        </Link>
    )
}

function TodayHero({ today, canSell }: { today: HomeToday; canSell: boolean }) {
    const vs = change(today.sales_cents, today.last_week_same_time_cents)
    return (
        <section className="rounded-2xl bg-plum p-5 text-white shadow-card">
            <div className="flex items-center justify-between gap-3 text-[14px] text-blush-300">
                <span className="font-semibold">Total sold</span>
                <span className="inline-flex items-center gap-1.5">
                    <ClockIcon size={15} />
                    Today
                </span>
            </div>
            <div className="mt-3 flex items-end justify-between gap-3">
                <div className="min-w-0">
                    <strong className="tabular block text-[36px] leading-none font-bold tracking-tight break-words">{formatKes(today.sales_cents)}</strong>
                    <span className="mt-2 block text-[13px] text-blush-300">
                        {plural(today.sales_count, 'sale')} recorded
                        {vs && (
                            <>
                                {' · '}
                                <span className={cx('font-semibold', vs.up ? 'text-[#9fdcb3]' : 'text-[#f3a99d]')}>{vs.text}</span> on last {today.last_week_weekday}
                            </>
                        )}
                    </span>
                </div>
                {canSell && (
                    <Link
                        to="/sell"
                        className="inline-flex min-h-11 flex-none items-center gap-2 rounded-lg bg-blush-100 px-4 text-[14px] font-semibold text-plum transition select-none active:scale-95 active:bg-blush-200"
                    >
                        <CartIcon size={18} />
                        New sale
                    </Link>
                )}
            </div>
        </section>
    )
}

function MoneyTiles({ today }: { today: HomeToday }) {
    const money: [string, number, (p: IconProps) => React.JSX.Element][] = [
        ['Cash in', today.in_by_method.cash, BanknoteIcon],
        ['Send money', today.in_by_method.send_money, PhoneIcon],
        ['Paybill in', today.in_by_method.paybill, CardIcon],
        ['Spent', today.expenses_cents, ReceiptIcon],
    ]
    return (
        <dl className="grid grid-cols-2 gap-3">
            {money.map(([label, cents, Icon]) => (
                <div key={label} className={cx(tile, 'p-4')}>
                    <dt className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-muted">
                        <Icon size={16} className="text-plum-300" />
                        {label}
                    </dt>
                    <dd className="tabular mt-2 text-[20px] font-bold text-plum">{formatKes(cents)}</dd>
                </div>
            ))}
        </dl>
    )
}

function DrawerTile({ today }: { today: HomeToday }) {
    const canCount = useCan('close_day')
    const count = today.count
    return (
        <div className={cx(tile, 'p-4')}>
            {count ? (
                <div>
                    <p className="text-[13px] font-semibold text-ink-muted">Day closed{count.counted_by ? `, counted by ${count.counted_by}` : ''}</p>
                    <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                        <strong className="tabular text-[20px] font-bold text-plum">{formatKes(count.counted_cents)}</strong>
                        {count.difference_cents === 0 ? (
                            <span className="text-[13px] font-semibold text-success">Matches</span>
                        ) : (
                            <span className="text-[13px] font-semibold text-danger">
                                {formatKes(Math.abs(count.difference_cents))} {count.difference_cents < 0 ? 'short' : 'over'}
                            </span>
                        )}
                    </p>
                </div>
            ) : (
                <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-ink-muted">Expected in the drawer</p>
                        <strong className="tabular mt-1.5 block text-[20px] font-bold text-plum">{formatKes(today.expected_cash_cents)}</strong>
                    </div>
                    {canCount && (
                        <Link
                            to="/day-book?count=1"
                            className="inline-flex min-h-11 flex-none items-center rounded-lg border border-line px-4 text-[14px] font-semibold text-plum transition select-none active:bg-blush-100"
                        >
                            Count cash
                        </Link>
                    )}
                </div>
            )}
            {today.put_on_account_cents > 0 && <p className="mt-2 text-xs text-ink-muted">{formatKes(today.put_on_account_cents)} given on "to pay" today.</p>}
        </div>
    )
}

function PhoneMonth({ month }: { month: HomeMonth }) {
    const vs = change(month.sales_cents, month.last_month_same_time_cents)
    const best = month.best_seller_week
    return (
        <PhoneSection title={`${month.name} so far`} action={<SectionLink to="/reports">Reports</SectionLink>}>
            <div className={cx(tile, 'divide-y divide-line-soft')}>
                <div className="px-4 py-3.5">
                    <strong className="tabular block text-[24px] leading-tight font-bold tracking-tight text-plum">{formatKes(month.sales_cents)}</strong>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                        {vs ? (
                            <>
                                <span className={cx('font-bold', vs.up ? 'text-success' : 'text-danger')}>{vs.text}</span> on {month.last_month_name} by this date (
                                {formatKes(month.last_month_same_time_cents)})
                            </>
                        ) : (
                            `No sales recorded in ${month.last_month_name} by this date.`
                        )}
                    </p>
                </div>
                <div className="px-4 py-3">
                    <p className="text-[12px] font-semibold text-ink-muted">Best seller this week</p>
                    {best ? (
                        <p className="mt-0.5 text-[14px]">
                            <span className="font-semibold text-plum">{best.name}</span>
                            <span className="text-ink-muted">
                                {' '}
                                · {quantityLabel(best.quantity, best.unit)} · {formatKes(best.total_cents)}
                            </span>
                        </p>
                    ) : (
                        <p className="mt-0.5 text-[14px] text-ink-muted">Nothing sold this week</p>
                    )}
                </div>
                {month.owing_customers > 0 ? (
                    <Link to="/customers?owing=1" className="flex items-center gap-3 px-4 py-3 transition select-none active:bg-blush-50">
                        <span className="min-w-0 flex-1">
                            <span className="block text-[12px] font-semibold text-ink-muted">Owed to the shop</span>
                            <span className="tabular block text-[15px] font-bold text-danger">{formatKes(month.owed_cents)}</span>
                            <span className="block text-xs text-ink-muted">
                                {plural(month.owing_customers, 'customer')}
                                {month.top_debtor && `, most by ${month.top_debtor.name} (${formatKes(month.top_debtor.owed_cents)})`}
                            </span>
                        </span>
                        <ChevronRightIcon className="size-4 flex-none text-ink-faint" />
                    </Link>
                ) : (
                    <div className="px-4 py-3">
                        <p className="text-[12px] font-semibold text-ink-muted">Owed to the shop</p>
                        <p className="mt-0.5 text-[14px] text-ink-muted">Nobody owes anything</p>
                    </div>
                )}
            </div>
        </PhoneSection>
    )
}

function PhoneStock({ data }: { data: Dashboard }) {
    const canAudit = useCan('view_audit')
    const rows: { key: string; label: string; note: string; to?: string; icon: (p: IconProps) => React.JSX.Element; warn?: boolean }[] = [
        {
            key: 'fabric',
            label: 'Fabric in stock',
            note: data.active_rolls === 0 ? `${formatMetres(data.balance_cm)} · no rolls recorded` : `${formatMetres(data.balance_cm)} · ${plural(data.active_rolls, 'roll')}`,
            to: '/rolls',
            icon: RollIcon,
        },
    ]
    if (data.low_rolls.length > 0) {
        rows.push({ key: 'low-rolls', label: 'Rolls running low', note: `${plural(data.low_rolls.length, 'roll')} at the alert level`, to: '/rolls?low=1', icon: AlertTriangleIcon, warn: true })
    }
    if (data.low_products.length > 0) {
        rows.push({
            key: 'low-products',
            label: 'Products running low',
            note: data.low_products
                .slice(0, 2)
                .map((p) => `${p.name} (${quantityLabel(p.quantity, p.unit)})`)
                .join(', ') + (data.low_products.length > 2 ? ` and ${data.low_products.length - 2} more` : ''),
            to: '/products?show=low',
            icon: TagIcon,
            warn: true,
        })
    }
    if (data.corrections_today > 0) {
        rows.push({ key: 'corrections', label: 'Count corrections today', note: 'stock changed by hand', to: canAudit ? '/audit' : undefined, icon: AuditIcon, warn: true })
    }
    if (data.stock_value_cents !== undefined) {
        rows.push({ key: 'value', label: 'Stock at cost', note: `${formatKes(data.stock_value_cents)} of fabric left, at purchase price`, icon: BanknoteIcon })
    }

    return (
        <PhoneSection title="Stock at a glance" action={<SectionLink to="/rolls">View stock</SectionLink>}>
            <ul className={cx(tile, 'divide-y divide-line-soft overflow-hidden')}>
                {rows.map((r) => {
                    const body = (
                        <>
                            <span className={cx('grid size-9 flex-none place-items-center rounded-xl', r.warn ? 'bg-amber-100 text-amber-800' : 'bg-blush-100 text-rose-dark')}>
                                <r.icon size={18} />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block text-[15px] font-semibold text-plum">{r.label}</span>
                                <span className="block truncate text-[13px] text-ink-muted">{r.note}</span>
                            </span>
                            {r.to && <ChevronRightIcon className="size-4 flex-none text-ink-faint" />}
                        </>
                    )
                    return (
                        <li key={r.key}>
                            {r.to ? (
                                <Link to={r.to} className="flex min-h-16 items-center gap-3 px-3.5 py-3 transition select-none active:bg-blush-50">
                                    {body}
                                </Link>
                            ) : (
                                <div className="flex min-h-16 items-center gap-3 px-3.5 py-3">{body}</div>
                            )}
                        </li>
                    )
                })}
            </ul>
        </PhoneSection>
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
