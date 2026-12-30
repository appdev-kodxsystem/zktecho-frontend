import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PayBreakdown } from '../components/PayBreakdown'
import { MonthPicker, statusText } from '../components/ui'
import { lateRuleText, monthReport } from '../lib/attendance'
import { clock, DAY, dayName, duration, mediumDate, monthName, rupees, shortDate } from '../lib/time'
import { useMonth } from '../lib/useMonth'
import { useStore } from '../store'
import type { DayRecord, MonthReport } from '../types'
import { NotFound } from './NotFound'

/** Print view: one A4 page per employee. "Save as PDF" is in the browser's print window. */
export function SlipsPage() {
  const { everyone, records, settings, now, isManager } = useStore()
  const { month, months, setMonth } = useMonth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const id = params.get('id')

  const reports = everyone
    .filter((e) => !id || e.id === id)
    .map((e) => monthReport(e, month, records, settings, now))
    .filter((r) => id || r.notEmployedDays < r.days.length)

  // Browsers suggest the page title as the PDF's file name.
  const title = `${id && reports[0] ? reports[0].employee.name : 'All employees'} - ${monthName(month)}`
  useEffect(() => {
    const before = document.title
    document.title = title
    return () => { document.title = before }
  }, [title])

  if (reports.length === 0) return <main><NotFound what="slip" /></main>

  return (
    <div className="slips">
      <div className="slip-bar">
        <button type="button" className="btn" onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate(isManager ? '/payroll' : '/me'))}><ArrowLeft size={16} aria-hidden /> Back</button>
        <MonthPicker month={month} months={months} onChange={setMonth} />
        <p>{reports.length === 1 ? '1 page' : `${reports.length} pages`}. To save a PDF, choose “Save as PDF” in the print window.</p>
        <button type="button" className="btn primary" onClick={() => window.print()}><Printer size={16} aria-hidden /> Print or save PDF</button>
      </div>
      {reports.map((r) => <Slip key={r.employee.id} report={r} />)}
    </div>
  )
}

function outText(d: DayRecord) {
  if (d.out !== null) return clock(d.out) + (d.out >= DAY ? ' *' : '')
  if (d.missingOut) return 'No check-out'
  return d.in !== null ? 'Working' : '–'
}

function Slip({ report: r }: { report: MonthReport }) {
  const { settings, now } = useStore()
  const e = r.employee
  const shifts = [...new Set(r.days.map((d) => d.shift).filter((s) => s !== null))]
  return (
    <article className="slip">
      <header>
        <div className="slip-brand">{settings.logo && <img src={settings.logo} alt="" />}<div><h1>{settings.restaurant}</h1><p>Attendance and salary, {monthName(r.month)}</p></div></div>
        <div><h2>{e.name}</h2><p>ID {e.id}{e.role && ` · ${e.role}`}</p>
          <p>{shifts.map((s) => `${settings.shifts[s].name}, ${clock(settings.shifts[s].start)} – ${clock(settings.shifts[s].end)}`).join(' / ')}</p></div>
      </header>
      {!r.complete && <p className="slip-warn">Not final. Covers the month up to {mediumDate(now.date)}.</p>}
      <table>
        <thead><tr><th>Date</th><th>Status</th><th>Check-in</th><th>Check-out</th><th className="num">Worked</th><th className="num">Late by</th><th className="num">Deducted</th></tr></thead>
        <tbody>
          {r.days.map((d) => {
            const blank = d.status === 'upcoming'
            return (
              <tr key={d.date} className={`p-${d.status}`}>
                <td>{dayName(d.date)} {shortDate(d.date)}</td>
                <td>{blank ? '' : statusText[d.status]}</td>
                <td>{blank ? '' : d.in !== null ? clock(d.in) : '–'}</td>
                <td>{blank ? '' : outText(d)}</td>
                <td className="num">{d.workedMinutes ? duration(d.workedMinutes) : ''}</td>
                <td className="num">{d.lateMinutes ? duration(d.lateMinutes) : ''}</td>
                <td className="num">{d.deduction ? rupees(d.deduction) : ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="slip-end">
        <div className="slip-notes">
          <p>Present {r.presentDays} · Late {r.lateDays} · Absent {r.absentDays} · Paid leave {r.leaveDays} · Off {r.offDays}</p>
          <p>Late rule: {lateRuleText(settings)}. Grace period: {settings.graceMinutes} minutes.</p>
          {r.days.some((d) => (d.out ?? 0) >= DAY) && <p>* Checked out after midnight, on the next day.</p>}
          <div className="sign"><span>Employee signature</span><span>Manager signature</span></div>
        </div>
        <PayBreakdown report={r} />
      </div>
    </article>
  )
}
