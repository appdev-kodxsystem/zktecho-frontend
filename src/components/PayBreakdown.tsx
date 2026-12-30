import { rupees } from '../lib/time'
import type { MonthReport } from '../types'

const minus = (n: number) => (n ? `− ${rupees(n)}` : rupees(0))
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

export function PayBreakdown({ report: r }: { report: MonthReport }) {
  return (
    <dl className="breakdown">
      <div><dt>Monthly salary</dt><dd>{rupees(r.salary)}</dd></div>
      {r.notEmployedDays > 0 && <div><dt>Not employed <small>{days(r.notEmployedDays)}</small></dt><dd>{minus(r.notEmployedDeduction)}</dd></div>}
      <div><dt>Late <small>{days(r.lateDays)}</small></dt><dd>{minus(r.lateDeduction)}</dd></div>
      <div><dt>Absent <small>{days(r.absentDays)}</small></dt><dd>{minus(r.absentDeduction)}</dd></div>
      {r.leaveDays > 0 && <div><dt>Paid leave <small>{days(r.leaveDays)}</small></dt><dd>{rupees(0)}</dd></div>}
      <div className="total"><dt>{r.complete ? 'To pay' : 'Expected pay'}</dt><dd>{rupees(r.net)}</dd></div>
    </dl>
  )
}
