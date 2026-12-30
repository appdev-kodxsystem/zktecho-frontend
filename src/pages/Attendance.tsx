import { useSearchParams } from 'react-router-dom'
import { LeaveAction } from '../components/actions'
import { DateRange, Pager, ResultBar, SearchBox, usePaging } from '../components/filters'
import { Select } from '../components/Select'
import { CheckOut, Empty, PageHead, Person, Segmented, ShiftName, Status, statusText, Time, ViewLink } from '../components/ui'
import { dayRecord } from '../lib/attendance'
import { datesOfMonth, duration, longDate, mediumDate, shortDate, dayName } from '../lib/time'
import { useStore } from '../store'
import type { DayStatus } from '../types'

const statuses: DayStatus[] = ['ontime', 'late', 'absent', 'notin', 'leave', 'off']

export function AttendancePage() {
  const { now, everyone, records, settings, months } = useStore()
  const [params, setParams] = useSearchParams()
  const first = `${months.at(-1)}-01`
  const clamp = (d: string | null, fallback: string) => (d && d >= first && d <= now.date ? d : fallback)
  const legacy = params.get('date')
  let from = clamp(params.get('from') ?? legacy, now.date)
  let to = clamp(params.get('to') ?? legacy, from)
  if (to < from) [from, to] = [to, from]
  const shift = params.get('shift') ?? 'all'
  const status = params.get('status') ?? 'all'
  const search = params.get('q') ?? ''
  const sort = params.get('sort') ?? 'date'

  const set = (changes: Record<string, string>) =>
    setParams((p) => {
      p.delete('date')
      for (const [key, value] of Object.entries(changes)) {
        if (value && value !== 'all' && !(key === 'sort' && value === 'date')) p.set(key, value)
        else p.delete(key)
      }
      return p
    }, { replace: true })

  // Every day in the range, newest first, for everyone who worked there that day.
  const days: string[] = []
  for (const m of [...months].reverse()) for (const d of datesOfMonth(m)) if (d >= from && d <= to && d <= now.date) days.push(d)
  days.reverse()
  const multi = from !== to
  const present = days.flatMap((date) =>
    everyone
      .map((employee) => ({ employee, date, day: dayRecord(employee, date, records, settings, now) }))
      .filter((r) => r.day.status !== 'none' && r.day.status !== 'left' && r.day.status !== 'upcoming'))
  const needle = search.trim().toLowerCase()
  const matches = present.filter(
    ({ employee, day }) =>
      (shift === 'all' || day.shift === shift) &&
      (!needle || employee.name.toLowerCase().includes(needle) || employee.id === needle),
  )
  const inStatus = matches.filter((r) => status === 'all' || r.day.status === status)
  const rows = [...inStatus]
  if (sort === 'name') rows.sort((a, b) => a.employee.name.localeCompare(b.employee.name) || (a.date < b.date ? 1 : -1))
  if (sort === 'late') rows.sort((a, b) => b.day.lateMinutes - a.day.lateMinutes)
  const filtered = shift !== 'all' || status !== 'all' || !!needle
  const paging = usePaging(rows, 50, `${from}|${to}|${shift}|${status}|${needle}|${sort}`)
  const clear = () => set({ shift: 'all', status: 'all', q: '' })

  return (
    <>
      <PageHead title="Attendance" sub={multi ? `${mediumDate(from)} to ${mediumDate(to)}` : longDate(from)} />

      <div className="filters">
        <DateRange from={from} to={to} today={now.date} min={first} max={now.date} allLabel="Since the start"
          onChange={(f, t) => set({ from: f, to: t })} />
        <SearchBox label="Search by name or ID" placeholder="Name or ID" value={search} onChange={(v) => set({ q: v })} />
        <Segmented
          label="Shift"
          value={shift}
          onChange={(v) => set({ shift: v })}
          options={[{ value: 'all', label: 'Both shifts' }, ...Object.values(settings.shifts).map((s) => ({ value: s.id as string, label: s.name }))]}
        />
        <Select
          label="Status"
          value={status}
          onChange={(v) => set({ status: v })}
          options={[
            { value: 'all', label: 'Any status' },
            ...statuses.map((s) => ({ value: s as string, label: statusText[s], hint: String(matches.filter((r) => r.day.status === s).length) })),
          ]}
        />
        <Select
          label="Sort by"
          value={sort}
          onChange={(v) => set({ sort: v })}
          options={[{ value: 'date', label: 'Newest first' }, { value: 'name', label: 'Name' }, { value: 'late', label: 'Most late' }]}
        />
      </div>
      <ResultBar shown={rows.length} total={present.length} noun="records" filtered={filtered} onClear={clear} />

      <section className="card flush">
        {rows.length === 0 ? (
          <Empty>{present.length === 0 ? 'No attendance in these dates.' : 'No one matches these filters.'}</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>{multi && <th>Date</th>}<th>Shift</th><th>Status</th><th>Check-in</th><th>Check-out</th><th className="num">Late by</th><th className="num">Worked</th><th><span className="sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {paging.rows.map(({ employee, day, date }) => (
                  <tr key={`${employee.id}|${date}`}>
                    <td><Person employee={employee} /></td>
                    {multi && <td className="nowrap">{dayName(date)} {shortDate(date)}</td>}
                    <td><ShiftName id={day.shift} /></td>
                    <td><Status status={day.status} /></td>
                    <td><Time value={day.in} /></td>
                    <td><CheckOut day={day} /></td>
                    <td className="num">{day.lateMinutes ? duration(day.lateMinutes) : <span className="muted">–</span>}</td>
                    <td className="num">{day.workedMinutes ? duration(day.workedMinutes) : <span className="muted">–</span>}</td>
                    <td className="num actions-cell"><LeaveAction employee={employee} day={day} /><ViewLink employee={employee} search={`?month=${date.slice(0, 7)}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager {...paging} setPage={paging.setPage} />
      </section>
    </>
  )
}
