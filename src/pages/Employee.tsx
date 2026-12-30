import { ArrowLeft, Pencil, Printer, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LeaveAction, RemoveDialog, RestoreDialog } from '../components/actions'
import { EmployeeDialog } from '../components/EmployeeDialog'
import { PayBreakdown } from '../components/PayBreakdown'
import { DateRange, ResultBar } from '../components/filters'
import { CheckOut, MonthPicker, PageHead, Segmented, Status, statusText, Time } from '../components/ui'
import { lateRuleText, monthReport, scheduleOn } from '../lib/attendance'
import { clock, dayName, duration, mediumDate, rupees, shortDate, WEEKDAYS } from '../lib/time'
import { useMonth } from '../lib/useMonth'
import { useStore } from '../store'
import { NotFound } from './NotFound'

/** `id` is given for an employee's own page; managers reach it through the URL. */
export function EmployeePage({ id: own }: { id?: string }) {
  const params = useParams()
  const id = own ?? params.id
  const { everyone, records, settings, now, isManager } = useStore()
  const { month, months, setMonth } = useMonth()
  const [dialog, setDialog] = useState<'edit' | 'remove' | 'restore' | null>(null)
  const [show, setShow] = useState<'all' | 'late' | 'absent' | 'leave'>('all')
  const [range, setRange] = useState<[string, string] | null>(null)

  const employee = everyone.find((e) => e.id === id)
  if (!employee) return <NotFound what="employee" />

  const report = monthReport(employee, month, records, settings, now)
  const schedule = scheduleOn(employee, now.date)
  const shift = settings.shifts[schedule.shift]
  const upcoming = employee.schedules.find((s) => s.from > now.date)
  const upcomingShift = upcoming && settings.shifts[upcoming.shift]
  const past = report.days.filter((d) => d.date <= now.date && !['none', 'left', 'upcoming'].includes(d.status))
  const first = `${month}-01`
  const last = past.length ? past[past.length - 1].date : first
  const [from, to] = range && range[0] >= first && range[1] <= `${month}-31` ? range : [first, last]
  const inRange = past.filter((d) => d.date >= from && d.date <= to)
  const rows = inRange.filter((d) => show === 'all' || d.status === show)
  const filtered = show !== 'all' || from !== first || to !== last

  return (
    <>
      {isManager && <Link to="/employees" className="back"><ArrowLeft size={16} aria-hidden /> Employees</Link>}
      <PageHead
        title={employee.name}
        sub={<>ID {employee.id}{employee.role && ` · ${employee.role}`} · {shift.name} shift, {clock(shift.start)} – {clock(shift.end)} · {schedule.weeklyOff === null ? 'No weekly day off' : `${WEEKDAYS[schedule.weeklyOff]} off`}{upcoming && upcomingShift && <> · From {mediumDate(upcoming.from)}: {upcomingShift.name} shift, {upcoming.weeklyOff === null ? 'no weekly day off' : `${WEEKDAYS[upcoming.weeklyOff]} off`}</>}</>}
      >
        {!isManager ? null : employee.removed ? (
          <button type="button" className="btn" onClick={() => setDialog('restore')}><RotateCcw size={16} aria-hidden /> Restore</button>
        ) : (
          <>
            <button type="button" className="btn danger-text" onClick={() => setDialog('remove')}><Trash2 size={16} aria-hidden /> Remove</button>
            <button type="button" className="btn" onClick={() => setDialog('edit')}><Pencil size={16} aria-hidden /> Edit</button>
          </>
        )}
        <Link className="btn primary" to={`/slips?month=${month}&id=${employee.id}`}><Printer size={16} aria-hidden /> Print month</Link>
      </PageHead>

      {employee.removed && <p className="notice gone">Removed. The last working day was {mediumDate(employee.removed.lastDay)}.</p>}

      <div className="month-bar">
        <MonthPicker month={month} months={months} onChange={setMonth} />
        <p><strong>{report.lateDays}</strong> late · <strong>{report.presentDays - report.lateDays}</strong> on time · <strong>{report.absentDays}</strong> absent · <strong>{report.leaveDays}</strong> paid leave · <strong>{report.offDays}</strong> off</p>
      </div>

      <ol className="days" aria-label="Status by day">
        {report.days.map((d) => (
          <li key={d.date} className={`s-${d.status}`} title={`${shortDate(d.date)}: ${statusText[d.status]}`}>
            <small>{dayName(d.date).slice(0, 2)}</small>
            <b>{Number(d.date.slice(8))}</b>
            <span>{{ ontime: 'In', late: 'Late', absent: 'Abs', off: 'Off', notin: '…', leave: 'Leave', upcoming: '', none: '', left: '' }[d.status]}</span>
          </li>
        ))}
      </ol>

      <div className="detail">
        <section className="card flush">
          <div className="card-head">
            <h2>Check-ins and check-outs</h2>
            <Segmented label="Show days" value={show} onChange={setShow}
              options={[{ value: 'all', label: 'All' }, { value: 'late', label: 'Late' }, { value: 'absent', label: 'Absent' }, { value: 'leave', label: 'Leave' }]} />
          </div>
          <div className="filters inner">
            <DateRange label="Days" from={from} to={to} today={last} min={first} max={last} allLabel="Whole month" onChange={(f, t) => setRange([f, t])} />
          </div>
          <ResultBar shown={rows.length} total={past.length} noun="days" quiet filtered={filtered} onClear={() => { setShow('all'); setRange(null) }} />
          {rows.length === 0 ? <p className="empty">No {show === 'all' ? '' : show} days in this month.</p> : (
            <div className="scroll">
              <table>
                <thead><tr><th>Date</th><th>Status</th><th>Check-in</th><th>Check-out</th><th className="num">Late by</th><th className="num">Deducted</th><th><span className="sr">Leave</span></th></tr></thead>
                <tbody>
                  {rows.map((d) => (
                    <tr key={d.date}>
                      <td className="nowrap">{dayName(d.date)} {shortDate(d.date)}</td>
                      <td><Status status={d.status} /></td>
                      <td><Time value={d.in} /></td>
                      <td><CheckOut day={d} /></td>
                      <td className="num">{d.lateMinutes ? duration(d.lateMinutes) : <span className="muted">–</span>}</td>
                      <td className="num">{d.deduction ? rupees(d.deduction) : <span className="muted">–</span>}</td>
                      <td className="num"><LeaveAction employee={employee} day={d} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card pay">
          <h2>{report.complete ? 'Salary for the month' : 'Salary this month'}</h2>
          <PayBreakdown report={report} />
          <p className="hint">
            {lateRuleText(settings)}. One day of pay is {rupees(report.perDay)}.{' '}
            {!report.complete && 'The month is still running, so this is the full salary minus cuts so far. '}
            {report.missingOuts > 0 && `${report.missingOuts} missing check-out${report.missingOuts > 1 ? 's' : ''}, with no deduction.`}
          </p>
        </section>
      </div>
      {dialog === 'edit' && <EmployeeDialog employee={employee} onClose={() => setDialog(null)} />}
      {dialog === 'remove' && <RemoveDialog employee={employee} onClose={() => setDialog(null)} />}
      {dialog === 'restore' && <RestoreDialog employee={employee} onClose={() => setDialog(null)} />}
    </>
  )
}
