import { UserPlus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrivalStrip } from '../components/ArrivalStrip'
import { LeaveAction } from '../components/actions'
import { LateTrend } from '../components/LateTrend'
import { PageHead, Person, ViewLink } from '../components/ui'
import { dayRecord, punchKey, shiftEnd } from '../lib/attendance'
import { addDays, clock, duration, longDate } from '../lib/time'
import { DateRange } from '../components/filters'
import { useStore } from '../store'
import type { DayRecord, Employee, Shift } from '../types'

type Row = { employee: Employee; day: DayRecord }
const count = (rows: Row[], s: DayRecord['status']) => rows.filter((r) => r.day.status === s).length

export function TodayPage() {
  const { now, everyone, pending, records, settings, months } = useStore()
  const navigate = useNavigate()
  const onDate = (date: string): Row[] =>
    everyone
      .map((employee) => ({ employee, day: dayRecord(employee, date, records, settings, now) }))
      .filter((r) => r.day.status !== 'none' && r.day.status !== 'left')

  const rows = onDate(now.date)
  const late = count(rows, 'late')
  const missing = count(rows, 'notin') + count(rows, 'absent')

  const trend = Array.from({ length: 30 }, (_, i) => {
    const date = addDays(now.date, i - 29)
    const lates = onDate(date).filter((r) => r.day.status === 'late')
    const inShift = (id: string) => lates.filter((r) => r.day.shift === id).length
    return { date, morning: inShift('morning'), evening: inShift('evening') }
  })

  const feed = [...rows.map((r) => r.employee), ...pending]
    .flatMap((e) => {
      const p = records.punches.get(punchKey(e.id, now.date))
      return [
        { e, at: p?.in ?? null, type: 'Check-in' },
        { e, at: p?.out ?? null, type: 'Check-out' },
      ]
    })
    .filter((x): x is typeof x & { at: number } => x.at !== null)
    .sort((a, b) => b.at - a.at)
    .slice(0, 8)

  return (
    <>
      <PageHead title="Today" sub={`${longDate(now.date)}, as of ${clock(now.minutes)}`}>
        <DateRange label="Past days" from={now.date} to={now.date} today={now.date} min={`${months.at(-1)}-01`} max={now.date}
          allLabel="Everything so far" onChange={(f, t) => navigate(`/attendance?from=${f}&to=${t}`)} />
      </PageHead>

      {pending.length > 0 && (
        <Link to="/employees" className="notice">
          <UserPlus size={20} aria-hidden />
          <span>
            <strong>
              {pending.length === 1 ? '1 new person' : `${pending.length} new people`} enrolled on the machine
            </strong>{' '}
            Add their name, shift and salary to start tracking them.
          </span>
          <b>Add details</b>
        </Link>
      )}

      <dl className="figures">
        <div className="lead"><dt>Late today</dt><dd>{late}</dd></div>
        <div><dt>On time</dt><dd>{count(rows, 'ontime')}</dd></div>
        <div><dt>Not in or absent</dt><dd>{missing}</dd></div>
        <div><dt>Paid leave</dt><dd>{count(rows, 'leave')}</dd></div>
        <div><dt>Day off</dt><dd>{count(rows, 'off')}</dd></div>
        <div><dt>All employees</dt><dd>{rows.length}</dd></div>
      </dl>

      <div className="two">
        {Object.values(settings.shifts).map((shift) => (
          <ShiftPanel key={shift.id} shift={shift} rows={rows.filter((r) => r.day.shift === shift.id)} />
        ))}
      </div>

      <div className="two uneven">
        <LateTrend days={trend} settings={settings} />
        <section className="card">
          <div className="card-head"><h2>Latest from the machine</h2></div>
          <ul className="feed">
            {feed.map(({ e, at, type }) => (
              <li key={e.id + type}>
                <span className="time">{clock(at)}</span>
                <span>{e.name || <em>New user, ID {e.id}</em>}</span>
                <span className="muted">{type}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}

function ShiftPanel({ shift, rows }: { shift: Shift; rows: Row[] }) {
  const { settings, now } = useStore()
  const late = rows.filter((r) => r.day.status === 'late').sort((a, b) => b.day.lateMinutes - a.day.lateMinutes)
  const missing = rows.filter((r) => r.day.status === 'notin' || r.day.status === 'absent')
  const onLeave = rows.filter((r) => r.day.status === 'leave')
  const expected = rows.filter((r) => r.day.status !== 'off' && r.day.status !== 'leave')
  const state =
    now.minutes < shift.start ? 'Not started' : now.minutes < shiftEnd(shift) ? 'Running now' : 'Finished'

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2><i className={`dot ${shift.id}`} />{shift.name} shift</h2>
          <p>{clock(shift.start)} – {clock(shift.end)} · {state}</p>
        </div>
        <p className="late-count"><strong>{late.length}</strong> late of {expected.length}</p>
      </div>
      <ArrivalStrip shift={shift} grace={settings.graceMinutes} rows={rows} />
      <div className="legend">
        <span><i className="dot ontime" />On time</span>
        <span><i className="dot late" />Late</span>
        <span><i className="swatch" />{settings.graceMinutes} min grace</span>
      </div>
      <h3>Late</h3>
      {late.length === 0 ? (
        <p className="muted">Nobody is late in this shift.</p>
      ) : (
        <ul className="people">
          {late.map(({ employee, day }) => (
            <li key={employee.id}>
              <Person employee={employee} /><ViewLink employee={employee} search={`?month=${now.date.slice(0, 7)}`} />
              <span className="time">{clock(day.in!)}</span>
              <span className="late-by">{duration(day.lateMinutes)} late</span>
            </li>
          ))}
        </ul>
      )}
      {missing.length > 0 && (
        <>
          <h3>{now.minutes < shiftEnd(shift) ? 'Not in yet' : 'Absent'}</h3>
          <ul className="people">
            {missing.map((r) => <li key={r.employee.id}><Person employee={r.employee} /><ViewLink employee={r.employee} search={`?month=${now.date.slice(0, 7)}`} /><LeaveAction {...r} /></li>)}
          </ul>
        </>
      )}
      {onLeave.length > 0 && (
        <>
          <h3>Paid leave</h3>
          <ul className="people">
            {onLeave.map((r) => <li key={r.employee.id}><Person employee={r.employee} /><ViewLink employee={r.employee} search={`?month=${now.date.slice(0, 7)}`} /><LeaveAction {...r} /></li>)}
          </ul>
        </>
      )}
    </section>
  )
}
