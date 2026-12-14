import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { toProblem } from '../../../api/client'
import { api } from '../../../api/endpoints'
import type { AuditEvent } from '../../../api/types'
import { Avatar } from '../../../components/Avatar'
import { Chip, ChipRow } from '../../../components/Choice'
import { ButtonRow, DetailRow, ListSection } from '../../../components/List'
import { SearchInput } from '../../../components/SearchInput'
import { Button, EmptyState, ErrorNotice, Loading } from '../../../components/ui'
import { dayLabel, nairobiDate, timeOfDay } from '../../../day-book/dates'
import { Screen } from '../../../layout/Screen'
import { Sheet } from '../../../layout/Sheet'
import { cx } from '../../../lib/cx'
import { useDebounced } from '../../../lib/useDebounced'
import { formatDateTime, formatPhone } from '../../../lib/units'
import { actionLabel, AUDIT_GROUPS, auditSummary, detailText, human, isSerious } from '../../../settings/audit'

export const Route = createFileRoute('/_app/settings/audit')({ component: AuditLog })

/** Who did what, newest first. Nothing here can be edited or deleted. */
function AuditLog() {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<string | undefined>()
  const [open, setOpen] = useState<AuditEvent | null>(null)
  const term = useDebounced(q.trim())
  const events = useInfiniteQuery({
    queryKey: ['audit', term, group],
    queryFn: ({ pageParam }) => api.auditEvents({ q: term || undefined, group, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
    placeholderData: keepPreviousData,
  })
  const list = events.data?.pages.flatMap((p) => p.data) ?? []

  // Group by shop day, like the day book.
  const days: [string, AuditEvent[]][] = []
  for (const e of list) {
    const day = nairobiDate(e.created_at) ?? ''
    const last = days[days.length - 1]
    if (last && last[0] === day) last[1].push(e)
    else days.push([day, [e]])
  }

  return (
    <Screen
      title="Audit log"
      subtitle="Who did what. Can't be edited or deleted."
      back="/more"
      toolbar={
        <div className="grid gap-2.5">
          <SearchInput value={q} onChange={setQ} placeholder="Person, sale number, roll tag…" aria-label="Search the audit log" />
          <ChipRow>
            <Chip active={!group} onClick={() => setGroup(undefined)}>
              Everything
            </Chip>
            {AUDIT_GROUPS.map((g) => (
              <Chip key={g.value} active={group === g.value} onClick={() => setGroup(group === g.value ? undefined : g.value)}>
                {g.label}
              </Chip>
            ))}
          </ChipRow>
        </div>
      }
    >
      {events.error && <ErrorNotice problem={toProblem(events.error)} onRetry={() => events.refetch()} />}
      {events.isLoading && <Loading />}
      {events.data && list.length === 0 && <EmptyState title={q || group ? 'Nothing matches' : 'Nothing recorded yet'}>{q || group ? 'Try another word or filter.' : 'Sign-ins, sales, stock changes and account changes appear here.'}</EmptyState>}
      <div className={cx(events.isFetching && !events.isFetchingNextPage && 'opacity-60')}>
        {days.map(([day, items]) => (
          <ListSection key={day} title={day ? dayLabel(day) : 'Unknown day'}>
            {items.map((e) => (
              <ButtonRow
                key={e.id}
                onClick={() => setOpen(e)}
                leading={e.actor ? <Avatar name={e.actor.name} url={e.actor.avatar_url} size={40} /> : undefined}
                title={<span className={cx(isSerious(e.action) && 'text-danger')}>{actionLabel(e.action)}</span>}
                subtitle={[e.actor?.name ?? 'System', auditSummary(e)].filter(Boolean).join(' · ')}
                trailing={<span className="text-[13px] text-ink-muted">{timeOfDay(e.created_at)}</span>}
                chevron={false}
              />
            ))}
          </ListSection>
        ))}
      </div>
      {events.hasNextPage && (
        <Button variant="secondary" block busy={events.isFetchingNextPage} onClick={() => events.fetchNextPage()}>
          Show older
        </Button>
      )}

      {open && (
        <Sheet onClose={() => setOpen(null)} title={actionLabel(open.action)} description={formatDateTime(open.created_at)}>
          <ListSection>
            <DetailRow label="By">{open.actor ? `${open.actor.name} · ${formatPhone(open.actor.phone)}` : 'System'}</DetailRow>
            {open.ip_address && <DetailRow label="From">{open.ip_address}</DetailRow>}
            {Object.entries(open.details).map(([k, v]) => (
              <DetailRow key={k} label={human(k)}>
                <span className="whitespace-pre-line">{detailText(k, v)}</span>
              </DetailRow>
            ))}
          </ListSection>
        </Sheet>
      )}
    </Screen>
  )
}
