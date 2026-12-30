import { Printer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { Pager, ResultBar, SearchBox, usePaging } from '../components/filters'
import { Select } from '../components/Select'
import { Empty, MonthPicker, PageHead, Person, Segmented, ViewLink } from '../components/ui'
import { lateRuleText, monthReport, scheduleOn } from '../lib/attendance'
import { rupees } from '../lib/time'
import { useMonth } from '../lib/useMonth'
import { useStore } from '../store'
import type { MonthReport } from '../types'

export function PayrollPage() {
  const { everyone, records, settings, now } = useStore()
  const { month, months, setMonth } = useMonth()
  const [search, setSearch] = useState('')
  const [shift, setShift] = useState('all')
  const [cutsOnly, setCutsOnly] = useState(false)
  const [sort, setSort] = useState('name')
  const all = everyone
    .map((e) => monthReport(e, month, records, settings, now))
    .filter((r) => r.notEmployedDays < r.days.length)
  const needle = search.trim().toLowerCase()
  const reports = all
    .filter((r) => (!needle || r.employee.name.toLowerCase().includes(needle) || r.employee.id === needle) &&
      (shift === 'all' || scheduleOn(r.employee, month === months[0] ? now.date : `${month}-01`).shift === shift) &&
      (!cutsOnly || r.lateDeduction + r.absentDeduction + r.notEmployedDeduction > 0))
    .sort((a, b) => sort === 'pay' ? b.net - a.net : sort === 'cuts' ? (b.salary - b.net) - (a.salary - a.net) : a.employee.name.localeCompare(b.employee.name))
  const filtered = !!needle || shift !== 'all' || cutsOnly
  const paging = usePaging(reports, 50, `${month}|${needle}|${shift}|${cutsOnly}|${sort}`)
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
      <div className="filters">
        <SearchBox label="Search employees" placeholder="Name or ID" value={search} onChange={setSearch} />
        <Segmented label="Shift" value={shift} onChange={setShift}
          options={[{ value: 'all', label: 'Both shifts' }, ...Object.values(settings.shifts).map((s) => ({ value: s.id as string, label: s.name }))]} />
        <Segmented label="Cuts" value={cutsOnly ? 'cuts' : 'all'} onChange={(v) => setCutsOnly(v === 'cuts')}
          options={[{ value: 'all', label: 'Everyone' }, { value: 'cuts', label: 'With cuts' }]} />
        <Select label="Sort by" value={sort} onChange={setSort}
          options={[{ value: 'name', label: 'Name' }, { value: 'pay', label: 'Highest pay' }, { value: 'cuts', label: 'Biggest cuts' }]} />
      </div>
      <ResultBar shown={reports.length} total={all.length} noun="employees" filtered={filtered}
        onClear={() => { setSearch(''); setShift('all'); setCutsOnly(false) }} />
      <section className="card flush">
        {reports.length === 0 ? <Empty>No employee matches these filters.</Empty> : <div className="scroll">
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
              {paging.rows.map((r) => (
                <tr key={r.employee.id}>
                  <td><Person employee={r.employee} /></td>
                  <td className="num">{rupees(r.salary)}</td>
                  <td className="num">{r.lateDays}</td>
                  <td className="num">{cut(r.lateDeduction)}</td>
                  <td className="num">{r.absentDays}</td>
                  <td className="num">{cut(r.absentDeduction)}</td>
                  <td className="num">{r.leaveDays}</td>
                  {other && <td className="num">{cut(r.notEmployedDeduction)}</td>}
                  <td className="num"><strong>{rupees(r.net)}</strong></td>
                  <td className="num actions-cell"><ViewLink employee={r.employee} search={`?month=${month}`} /><Link className="icon-btn" aria-label={`Print slip for ${r.employee.name}`} to={`/slips?month=${month}&id=${r.employee.id}`}><Printer size={17} /></Link></td>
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
        </div>}
        <Pager {...paging} setPage={paging.setPage} />
      </section>
    </>
  )
}
