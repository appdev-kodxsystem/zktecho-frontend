import { Printer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MonthPicker, PageHead, Person } from '../components/ui'
import { lateRuleText, monthReport } from '../lib/attendance'
import { rupees } from '../lib/time'
import { useMonth } from '../lib/useMonth'
import { useStore } from '../store'
import type { MonthReport } from '../types'

export function PayrollPage() {
  const { everyone, records, settings, now } = useStore()
  const { month, months, setMonth } = useMonth()
  const reports = everyone
    .map((e) => monthReport(e, month, records, settings, now))
    .filter((r) => r.notEmployedDays < r.days.length)
  const sum = (f: (r: MonthReport) => number) => reports.reduce((s, r) => s + f(r), 0)
  const cut = (n: number) => (n ? rupees(n) : <span className="muted">–</span>)
  const other = sum((r) => r.notEmployedDeduction) > 0
  const running = month === months[0]

  return (
    <>
      <PageHead title="Payroll" sub={`${lateRuleText(settings)}. An absence costs one day of pay.`}>
        <Link className="btn primary" to={`/slips?month=${month}`}><Printer size={16} aria-hidden /> Print all slips</Link>
      </PageHead>
      <div className="month-bar">
        <MonthPicker month={month} months={months} onChange={setMonth} />
        {running && <p>This month is still running. Expected pay is the full salary minus cuts so far.</p>}
      </div>
      <section className="card flush">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Employee</th><th className="num">Salary</th><th className="num">Late days</th><th className="num">Late cut</th>
                <th className="num">Absent days</th><th className="num">Absent cut</th><th className="num">Paid leave</th>
                {other && <th className="num">Not employed</th>}
                <th className="num">{running ? 'Expected pay' : 'To pay'}</th><th><span className="sr">Print</span></th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.employee.id}>
                  <td><Person employee={r.employee} search={`?month=${month}`} /></td>
                  <td className="num">{rupees(r.salary)}</td>
                  <td className="num">{r.lateDays}</td>
                  <td className="num">{cut(r.lateDeduction)}</td>
                  <td className="num">{r.absentDays}</td>
                  <td className="num">{cut(r.absentDeduction)}</td>
                  <td className="num">{r.leaveDays}</td>
                  {other && <td className="num">{cut(r.notEmployedDeduction)}</td>}
                  <td className="num"><strong>{rupees(r.net)}</strong></td>
                  <td className="num"><Link className="icon-btn" aria-label={`Print slip for ${r.employee.name}`} to={`/slips?month=${month}&id=${r.employee.id}`}><Printer size={17} /></Link></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Total, {reports.length} employees</th>
                <td className="num">{rupees(sum((r) => r.salary))}</td>
                <td className="num">{sum((r) => r.lateDays)}</td>
                <td className="num">{rupees(sum((r) => r.lateDeduction))}</td>
                <td className="num">{sum((r) => r.absentDays)}</td>
                <td className="num">{rupees(sum((r) => r.absentDeduction))}</td>
                <td className="num">{sum((r) => r.leaveDays)}</td>
                {other && <td className="num">{rupees(sum((r) => r.notEmployedDeduction))}</td>}
                <td className="num">{rupees(sum((r) => r.net))}</td><td />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </>
  )
}
