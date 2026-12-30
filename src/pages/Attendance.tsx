import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { LeaveAction } from '../components/actions'
import { DatePicker } from '../components/DatePicker'
import { Select } from '../components/Select'
import { CheckOut, Empty, PageHead, Person, Segmented, ShiftName, Status, statusText, Time } from '../components/ui'
import { months } from '../data/mock'
import { dayRecord } from '../lib/attendance'
import { addDays, duration, longDate, monthOf } from '../lib/time'
import { useStore } from '../store'
import type { DayStatus } from '../types'

const statuses: DayStatus[] = ['ontime', 'late', 'absent', 'notin', 'leave', 'off']

export function AttendancePage() {
  const { now, everyone, records, settings } = useStore()
  const [params, setParams] = useSearchParams()
  const first = `${months.at(-1)}-01`
  const asked = params.get('date') ?? ''
  const date = asked >= first && asked <= now.date ? asked : now.date
  const shift = params.get('shift') ?? 'all'
  const status = params.get('status') ?? 'all'
  const search = params.get('q') ?? ''

  const set = (key: string, value: string) =>
    setParams((p) => {
      if (value && value !== 'all') p.set(key, value)
      else p.delete(key)
      return p
    }, { replace: true })

  const present = everyone
    .map((employee) => ({ employee, day: dayRecord(employee, date, records, settings, now) }))
    .filter((r) => r.day.status !== 'none' && r.day.status !== 'left')
  const needle = search.trim().toLowerCase()
  const rows = present.filter(
    ({ employee, day }) =>
      (shift === 'all' || day.shift === shift) &&
      (status === 'all' || day.status === status) &&
      (!needle || employee.name.toLowerCase().includes(needle) || employee.id === needle),
  )

  return (
    <>
      <PageHead title="Attendance" sub={longDate(date)}>
        <div className="stepper">
          <button type="button" aria-label="Previous day" disabled={date <= first} onClick={() => set('date', addDays(date, -1))}><ChevronLeft size={18} /></button>
          <DatePicker label="Date" value={date} min={first} max={now.date} onChange={(d) => set('date', d)} />
          <button type="button" aria-label="Next day" disabled={date >= now.date} onClick={() => set('date', addDays(date, 1))}><ChevronRight size={18} /></button>
        </div>
      </PageHead>

      <div className="filters">
        <label className="search">
          <Search size={17} aria-hidden />
          <input type="search" aria-label="Search by name or ID" placeholder="Name or ID" value={search} onChange={(e) => set('q', e.target.value)} />
        </label>
        <Segmented
          label="Shift"
          value={shift}
          onChange={(v) => set('shift', v)}
          options={[{ value: 'all', label: 'Both shifts' }, ...Object.values(settings.shifts).map((s) => ({ value: s.id as string, label: s.name }))]}
        />
        <Select
          label="Status"
          value={status}
          onChange={(v) => set('status', v)}
          options={[
            { value: 'all', label: 'Any status' },
            ...statuses.map((s) => ({
              value: s as string,
              label: statusText[s],
              hint: String(present.filter((r) => r.day.status === s && (shift === 'all' || r.day.shift === shift)).length),
            })),
          ]}
        />
      </div>

      <section className="card flush">
        {rows.length === 0 ? (
          <Empty>No one matches these filters on this day.</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr><th>Employee</th><th>Shift</th><th>Status</th><th>Check-in</th><th>Check-out</th><th className="num">Late by</th><th className="num">Worked</th><th><span className="sr">Leave</span></th></tr>
              </thead>
              <tbody>
                {rows.map(({ employee, day }) => (
                  <tr key={employee.id}>
                    <td><Person employee={employee} search={`?month=${monthOf(date)}`} /></td>
                    <td><ShiftName id={day.shift} /></td>
                    <td><Status status={day.status} /></td>
                    <td><Time value={day.in} /></td>
                    <td><CheckOut day={day} /></td>
                    <td className="num">{day.lateMinutes ? duration(day.lateMinutes) : <span className="muted">–</span>}</td>
                    <td className="num">{day.workedMinutes ? duration(day.workedMinutes) : <span className="muted">–</span>}</td>
                    <td className="num"><LeaveAction employee={employee} day={day} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
